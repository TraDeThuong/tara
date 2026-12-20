/**
 * Database integration tests for Career AI (tenant isolation, CV version concurrency,
 * Idempotency-Key, snapshot immutability). Opt-in because they need PostgreSQL:
 *
 *   pnpm --filter api test:db      (sets RUN_DB_TESTS=1)
 *
 * Each run creates two throwaway users and deletes them (cascading every row) at the end.
 * A mock LlmProvider is used, so no LLM API is ever called.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import type { StructuredJd } from '@tara/contracts';
import type { LlmProvider } from './llm/index.js';

const RUN = process.env.RUN_DB_TESTS === '1';

type Services = {
  prisma: typeof import('../../shared/db/prisma.js').prisma;
  AppError: typeof import('../../shared/errors/app-error.js').AppError;
  cv: typeof import('./cv/index.js');
  jd: typeof import('./career-ai.service.js');
  snapshot: typeof import('./analysis/profile-snapshot.port.js');
};

const STRUCTURED_JD: StructuredJd = {
  schemaVersion: '1.0.0',
  roleTitle: 'Frontend Engineer',
  seniorityLevel: 'Junior',
  domain: 'Web',
  hiringStatus: 'ACTIVE',
  targetTimeline: null,
  region: null,
  summary: 'Build Vue applications.',
  responsibilities: [],
  requirements: [
    {
      reqId: 'REQ-01',
      category: 'TECHNICAL_SKILL',
      importance: 'MANDATORY',
      originType: 'EXPLICIT',
      statement: 'Vue experience',
      keywords: ['Vue'],
    },
  ],
};

describe('career-ai DB integration', { skip: RUN ? false : 'set RUN_DB_TESTS=1 to run' }, () => {
  let s: Services;
  let ownerA: string;
  let ownerB: string;
  let jdA: string;
  let jdA2: string;
  let skillId: string;
  let extraSkillId: string;
  let llmCalls = 0;

  const fakeProvider: LlmProvider = {
    providerName: 'fake',
    async generateStructured(request) {
      llmCalls += 1;
      if (request.schemaName !== 'LlmTailoredCvDraft') {
        throw new Error(`Unexpected LLM call: ${request.schemaName}`);
      }
      // Small delay widens the race window for the concurrency test.
      await new Promise((resolve) => setTimeout(resolve, 20));
      const data = request.schema.parse({
        schemaVersion: '1.0.0',
        headline: null,
        summary: 'Vue engineer.',
        summaryProof: null,
        tailoringNotes: ['Prioritized Vue skills.'],
        targetedKeywords: ['Vue'],
        skillIds: [skillId],
        experiences: [],
        projects: [],
        education: [],
        certifications: [],
      });
      return {
        data,
        usage: {
          provider: 'fake',
          model: 'fake-1',
          promptVersion: request.promptVersion,
          inputTokens: 10,
          outputTokens: 10,
          latencyMs: 20,
          estimatedCostUsd: 0,
        },
      };
    },
  };

  async function createOwner(label: string): Promise<string> {
    const user = await s.prisma.user.create({
      data: {
        email: `it-${label}-${randomUUID()}@example.test`,
        passwordHash: 'not-a-real-hash',
        name: `Integration ${label}`,
      },
    });
    return user.id;
  }

  async function createReadyJd(ownerId: string): Promise<string> {
    const text = 'Frontend Engineer. Requirements: Vue experience.';
    const jd = await s.prisma.jobDescription.create({
      data: {
        ownerId,
        title: 'Frontend Engineer',
        sourceType: 'PASTE',
        rawExtractedText: text,
        normalizedText: text,
        contentHash: randomUUID(),
        processingStatus: 'READY',
        structuredRequirementsJson: STRUCTURED_JD,
        requirementsSchemaVersion: '1.0.0',
        structuringPromptVersion: (await import('./llm/index.js')).CAREER_AI_PROMPT_VERSION,
      },
    });
    return jd.id;
  }

  async function expectAppError(promise: Promise<unknown>, status: number, code: string) {
    await assert.rejects(promise, (err) => {
      assert.ok(err instanceof s.AppError, String(err));
      assert.equal(err.statusCode, status);
      assert.equal(err.code, code);
      return true;
    });
  }

  before(async () => {
    s = {
      prisma: (await import('../../shared/db/prisma.js')).prisma,
      AppError: (await import('../../shared/errors/app-error.js')).AppError,
      cv: await import('./cv/index.js'),
      jd: await import('./career-ai.service.js'),
      snapshot: await import('./analysis/profile-snapshot.port.js'),
    };
    ownerA = await createOwner('a');
    ownerB = await createOwner('b');
    await s.prisma.profile.create({
      data: { ownerId: ownerA, fullName: 'Owner A', headline: 'Frontend Developer', bioShort: 'Vue developer', bioLong: '' },
    });
    skillId = (
      await s.prisma.skill.create({
        data: { ownerId: ownerA, name: 'Vue', category: 'Frontend', proficiency: 'CORE', status: 'PUBLISHED' },
      })
    ).id;
    extraSkillId = (
      await s.prisma.skill.create({
        data: { ownerId: ownerA, name: 'TypeScript', category: 'Languages', proficiency: 'CORE', status: 'PUBLISHED' },
      })
    ).id;
    jdA = await createReadyJd(ownerA);
    jdA2 = await createReadyJd(ownerA);
  });

  after(async () => {
    if (!s) return;
    await s.prisma.user.deleteMany({ where: { id: { in: [ownerA, ownerB].filter(Boolean) } } });
    await s.prisma.$disconnect();
  });

  it('allocates distinct monotonic versionNumbers under concurrent generation', async () => {
    const results = await Promise.all(
      [0, 1, 2].map(() => s.cv.generateTailoredCv(ownerA, jdA, { templateId: 'classic-ats' }, { provider: fakeProvider })),
    );
    const numbers = results.map((r) => r.cv.versionNumber).sort((a, b) => a - b);
    assert.deepEqual(numbers, [1, 2, 3]);
  });

  it('replays an Idempotency-Key without a second LLM call and rejects reuse on another JD', async () => {
    const key = `it-${randomUUID()}`;
    const first = await s.cv.generateTailoredCv(ownerA, jdA, { templateId: 'modern-clean' }, { provider: fakeProvider, idempotencyKey: key });
    const callsAfterFirst = llmCalls;
    const replay = await s.cv.generateTailoredCv(ownerA, jdA, { templateId: 'modern-clean' }, { provider: fakeProvider, idempotencyKey: key });

    assert.equal(first.reused, false);
    assert.equal(replay.reused, true);
    assert.equal(replay.cv.id, first.cv.id);
    assert.equal(llmCalls, callsAfterFirst);

    await expectAppError(
      s.cv.generateTailoredCv(ownerA, jdA2, { templateId: 'classic-ats' }, { provider: fakeProvider, idempotencyKey: key }),
      409,
      'IDEMPOTENCY_KEY_CONFLICT',
    );
  });

  it('isolates tenants: another owner gets 404 on every JD and CV operation', async () => {
    const { cv } = await s.cv.generateTailoredCv(ownerA, jdA, { templateId: 'classic-ats' }, { provider: fakeProvider });

    await expectAppError(s.jd.getJdDetail(ownerB, jdA), 404, 'JD_NOT_FOUND');
    await expectAppError(s.jd.updateJd(ownerB, jdA, { title: 'hijack' }), 404, 'JD_NOT_FOUND');
    await expectAppError(s.jd.analyzeJobDescription(ownerB, jdA, { provider: fakeProvider }), 404, 'JD_NOT_FOUND');
    await expectAppError(s.jd.deleteJd(ownerB, jdA), 404, 'JD_NOT_FOUND');
    await expectAppError(s.cv.generateTailoredCv(ownerB, jdA, { templateId: 'classic-ats' }, { provider: fakeProvider }), 404, 'JD_NOT_FOUND');
    await expectAppError(s.cv.listJdCvVersions(ownerB, jdA), 404, 'JD_NOT_FOUND');
    await expectAppError(s.cv.getTailoredCv(ownerB, cv.id), 404, 'CV_VERSION_NOT_FOUND');
    await expectAppError(s.cv.updateTailoredCv(ownerB, cv.id, { title: 'hijack' }), 404, 'CV_VERSION_NOT_FOUND');
    await expectAppError(s.cv.recordCvExportEvent(ownerB, cv.id, 'MARKDOWN'), 404, 'CV_VERSION_NOT_FOUND');

    const stillThere = await s.cv.getTailoredCv(ownerA, cv.id);
    assert.notEqual(stillThere.title, 'hijack');
    await expectAppError(s.cv.deleteTailoredCv(ownerB, cv.id), 404, 'CV_VERSION_NOT_FOUND');
  });

  it('edits a CV without mutating the base Profile, allows re-adding owned skills, and rejects foreign sourceIds', async () => {
    const { cv } = await s.cv.generateTailoredCv(ownerA, jdA, { templateId: 'classic-ats' }, { provider: fakeProvider });
    const edited = structuredClone(cv.contentJson);
    edited.header.headline = 'Senior Vue Architect';
    edited.skills.push({
      category: 'Languages',
      items: [{ sourceId: extraSkillId, name: 'TypeScript', proficiency: 'CORE' }],
    });
    const savedEdited = await s.cv.updateTailoredCv(ownerA, cv.id, { contentJson: edited });
    assert.ok(savedEdited.contentJson.groundedSourceIds.includes(extraSkillId));

    const profile = await s.prisma.profile.findUnique({ where: { ownerId: ownerA } });
    assert.equal(profile?.headline, 'Frontend Developer');

    const foreign = structuredClone(cv.contentJson);
    foreign.skills[0]!.items[0]!.sourceId = randomUUID();
    await expectAppError(s.cv.updateTailoredCv(ownerA, cv.id, { contentJson: foreign }), 400, 'CV_SOURCE_ID_INVALID');

    await s.cv.deleteTailoredCv(ownerA, cv.id);
    await expectAppError(s.cv.getTailoredCv(ownerA, cv.id), 404, 'CV_VERSION_NOT_FOUND');
  });

  it('keeps CompatibilityAnalysis.profileSnapshotJson intact after source records change', async () => {
    const snap = await s.snapshot.getOwnerProfileSnapshot(ownerA);
    const analysis = await s.prisma.compatibilityAnalysis.create({
      data: {
        ownerId: ownerA,
        jobDescriptionId: jdA,
        overallScore: 80,
        confidenceLevel: 'HIGH',
        schemaVersion: '1.0.0',
        categoryScoresJson: [],
        reportJson: {},
        profileSnapshotJson: snap.snapshot as unknown as object,
        profileSnapshotHash: snap.snapshotHash,
        jdContentHash: 'x',
        provider: 'fake',
        model: 'fake-1',
        promptVersion: 'test',
        inputTokens: 0,
        outputTokens: 0,
        latencyMs: 0,
      },
    });

    await s.prisma.skill.update({ where: { id: skillId }, data: { name: 'Vue (renamed)' } });
    await s.prisma.profile.update({ where: { ownerId: ownerA }, data: { headline: 'Changed' } });

    const reloaded = await s.prisma.compatibilityAnalysis.findUniqueOrThrow({ where: { id: analysis.id } });
    const stored = reloaded.profileSnapshotJson as {
      skills: Array<{ id: string; name: string }>;
      profile: { headline: string };
    };
    assert.equal(stored.skills.find((item) => item.id === skillId)?.name, 'Vue');
    assert.equal(stored.profile.headline, 'Frontend Developer');
  });
});
