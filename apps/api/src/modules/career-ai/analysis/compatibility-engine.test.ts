import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  EvidenceItem,
  EvidenceSourceType,
  JdRequirementCategory,
  JdRequirementImportance,
  LlmCompatibilityAssessment,
  RequirementMatchStatus,
  StructuredJd,
} from '@tara/contracts';
import {
  buildDeterministicCompatibilityReport,
  isSnippetGrounded,
  reconcileVerdict,
} from './compatibility-engine.js';
import { computeStructuredJdHash } from './jd-structurer.js';
import { formatCompactProfileContext } from './profile-prompt-formatter.js';
import type { ProfileSnapshot } from './profile-snapshot.port.js';

const SKILL_ID = '11111111-1111-4111-8111-111111111111';
const PROJECT_ID = '22222222-2222-4222-8222-222222222222';
const PROFILE_ID = '33333333-3333-4333-8333-333333333333';

function makeSnapshot(overrides?: Partial<ProfileSnapshot>): ProfileSnapshot {
  return {
    schemaVersion: '1.0.0',
    profile: {
      id: PROFILE_ID,
      fullName: 'Test Owner',
      nickname: null,
      headline: 'Full-stack developer',
      bioShort: 'Builds Vue and Node.js products.',
      bioLong: '',
      location: 'Ho Chi Minh City',
      openToWork: true,
      contactEmail: null,
      socialLinks: {},
      defaultLocale: 'en',
    },
    skills: [
      {
        id: SKILL_ID,
        name: 'React',
        category: 'Frontend',
        proficiency: 'CORE',
        featured: true,
        status: 'PUBLISHED',
      },
    ],
    experiences: [],
    projects: [
      {
        id: PROJECT_ID,
        title: 'TARA Portfolio',
        slug: 'tara',
        summary: 'Portfolio platform built with Nuxt and Express.',
        description: 'Uses PostgreSQL with Prisma and Cloudflare R2 presigned uploads.',
        role: 'Solo developer',
        context: 'PERSONAL',
        organization: null,
        teamSize: 1,
        contributions: ['Designed the deterministic scoring engine'],
        startDate: null,
        endDate: null,
        isCurrent: true,
        techStack: ['Nuxt', 'Express', 'PostgreSQL', 'React'],
        repoUrl: null,
        liveUrl: null,
        featured: true,
        status: 'PUBLISHED',
      },
    ],
    education: [],
    certifications: [],
    ...overrides,
  };
}

function validIds(snapshot: ProfileSnapshot): Map<string, EvidenceSourceType> {
  const map = new Map<string, EvidenceSourceType>();
  if (snapshot.profile) map.set(snapshot.profile.id, 'PROFILE');
  snapshot.skills.forEach((s) => map.set(s.id, 'SKILL'));
  snapshot.projects.forEach((p) => map.set(p.id, 'PROJECT'));
  snapshot.experiences.forEach((e) => map.set(e.id, 'EXPERIENCE'));
  return map;
}

function req(
  reqId: string,
  category: JdRequirementCategory,
  importance: JdRequirementImportance,
  keywords: string[] = [],
) {
  return {
    reqId,
    category,
    importance,
    originType: 'EXPLICIT' as const,
    statement: `${reqId} statement`,
    keywords,
  };
}

function makeJd(requirements: StructuredJd['requirements']): StructuredJd {
  return {
    schemaVersion: '1.0.0',
    roleTitle: 'Frontend Engineer',
    seniorityLevel: null,
    domain: null,
    hiringStatus: 'ACTIVE',
    targetTimeline: null,
    region: null,
    summary: 'Test JD',
    responsibilities: [],
    requirements,
  };
}

function evaluation(reqId: string, matchStatus: RequirementMatchStatus, evidenceIds: string[] = []) {
  return { reqId, matchStatus, evidenceIds, partialReason: null, missingAspect: null, gapNote: null };
}

const reactEvidence: EvidenceItem = {
  evidenceId: 'EV-01',
  requirementId: 'REQ-01',
  sourceType: 'SKILL',
  sourceId: SKILL_ID,
  quotedSnippet: 'React',
  connectionExplanation: 'Core React skill.',
};

function makeAssessment(
  requirementEvaluations: LlmCompatibilityAssessment['requirementEvaluations'],
  overrides?: Partial<LlmCompatibilityAssessment>,
): LlmCompatibilityAssessment {
  return {
    schemaVersion: '1.0.0',
    executiveSummary: { summary: 's', verdict: 'v' },
    categoryRationales: [],
    requirementEvaluations,
    experienceGapAnalysis: { yearsAssessment: 'a', seniorityAlignment: 'a', domainGaps: [], summary: 'a' },
    technicalSkillsGapAnalysis: { matched: ['Kubernetes'], partial: [], missing: [], overqualified: ['React', 'Rust'] },
    projectRelevanceAnalysis: { relevantProjects: [], missingProjectProof: [], summary: 'a' },
    educationCertificationMatch: { status: 'a', details: 'a', notes: 'a' },
    languageSoftSkillsAssessment: { languageStatus: 'a', softSkillsStatus: 'a', notes: 'a' },
    strengths: [],
    weaknesses: [],
    improvementRecommendations: [],
    skillDevelopmentRoadmap: [],
    applicationRecommendations: { shouldApply: 'STRONG_YES', positioningStrategy: 'a', summary: 'a' },
    evidenceMap: [reactEvidence],
    ...overrides,
  };
}

function run(
  jd: StructuredJd,
  assessment: LlmCompatibilityAssessment,
  snapshot = makeSnapshot(),
  usedAiDigest = false,
) {
  return buildDeterministicCompatibilityReport({
    structuredJd: jd,
    assessment,
    snapshot,
    validSourceIds: validIds(snapshot),
    usedAiDigest,
  });
}

const twoTechJd = makeJd([
  req('REQ-01', 'TECHNICAL_SKILL', 'MANDATORY', ['React']),
  req('REQ-02', 'TECHNICAL_SKILL', 'PREFERRED', ['GraphQL']),
]);

const threeTechJd = makeJd([
  req('REQ-01', 'TECHNICAL_SKILL', 'MANDATORY', ['React']),
  req('REQ-02', 'TECHNICAL_SKILL', 'PREFERRED', ['GraphQL']),
  req('REQ-03', 'TECHNICAL_SKILL', 'MANDATORY', ['React']),
]);

describe('deterministic scoring monotonicity', () => {
  it('downgrading an unsupported partial claim never raises the score', () => {
    const partialWithEvidence = run(
      threeTechJd,
      makeAssessment(
        [
          evaluation('REQ-01', 'MATCHED', ['EV-01']),
          evaluation('REQ-02', 'PARTIALLY_MATCHED', ['EV-02']),
          evaluation('REQ-03', 'MATCHED', ['EV-03']),
        ],
        {
          evidenceMap: [
            reactEvidence,
            {
              ...reactEvidence,
              evidenceId: 'EV-02',
              requirementId: 'REQ-02',
              sourceType: 'PROJECT',
              sourceId: PROJECT_ID,
              quotedSnippet: 'Portfolio platform built with Nuxt and Express',
              connectionExplanation: 'Adjacent.',
            },
            { ...reactEvidence, evidenceId: 'EV-03', requirementId: 'REQ-03' },
          ],
        },
      ),
    );
    const downgraded = run(
      threeTechJd,
      makeAssessment([
        evaluation('REQ-01', 'MATCHED', ['EV-01']),
        evaluation('REQ-02', 'PARTIALLY_MATCHED'),
        evaluation('REQ-03', 'MATCHED', ['EV-03']),
      ], {
        evidenceMap: [
          reactEvidence,
          { ...reactEvidence, evidenceId: 'EV-03', requirementId: 'REQ-03' },
        ],
      }),
    );
    const notMet = run(
      threeTechJd,
      makeAssessment([
        evaluation('REQ-01', 'MATCHED', ['EV-01']),
        evaluation('REQ-02', 'NOT_MET'),
        evaluation('REQ-03', 'MATCHED', ['EV-03']),
      ], {
        evidenceMap: [
          reactEvidence,
          { ...reactEvidence, evidenceId: 'EV-03', requirementId: 'REQ-03' },
        ],
      }),
    );

    // Below HIGH confidence the visible score stops at 89; the raw score stays monotonic.
    const raw = (r: typeof downgraded) => r.report.scoringMeta!.uncappedScore ?? r.overallScore;
    assert.deepEqual([partialWithEvidence, downgraded, notMet].map(raw), [92, 91, 83]);
    assert.ok(downgraded.overallScore <= 89);
    assert.equal(notMet.overallScore, 83);

    const r2 = downgraded.report.requirementResults!.find((r) => r.reqId === 'REQ-02')!;
    assert.equal(r2.matchStatus, 'NOT_EVIDENCED');
    assert.equal(r2.statusSource, 'DOWNGRADED');
    assert.equal(r2.scoringWeight, 0.2);
  });

  it('a requirement omitted by the model is penalized, not ignored', () => {
    const omitted = run(
      threeTechJd,
      makeAssessment(
        [evaluation('REQ-01', 'MATCHED', ['EV-01']), evaluation('REQ-03', 'MATCHED', ['EV-03'])],
        {
          evidenceMap: [
            reactEvidence,
            { ...reactEvidence, evidenceId: 'EV-03', requirementId: 'REQ-03' },
          ],
        },
      ),
    );
    assert.equal(omitted.report.scoringMeta!.uncappedScore, 91);
    assert.equal(omitted.report.requirementResults![1]!.statusSource, 'SYNTHESIZED');
  });

  it('caps tiny/vague JDs (< 3 scored requirements) at 55 with LOW confidence', () => {
    const tiny = run(twoTechJd, makeAssessment([evaluation('REQ-01', 'MATCHED', ['EV-01'])]));
    assert.equal(tiny.overallScore, 55);
    assert.equal(tiny.confidenceLevel, 'LOW');
    assert.equal(tiny.report.scoringMeta!.uncappedScore, 83);
    assert.ok(tiny.report.scoringMeta!.scoreCapReason?.includes('< 3'));
  });
});

describe('category rules', () => {
  it('forces APPLICATION_PROCESS / JOB_OVERVIEW to NOT_APPLICABLE and excludes eligibility from the score', () => {
    const jd = makeJd([
      req('REQ-01', 'TECHNICAL_SKILL', 'MANDATORY', ['React']),
      req('REQ-02', 'APPLICATION_PROCESS', 'MANDATORY'),
      req('REQ-03', 'ELIGIBILITY_LOCATION', 'MANDATORY'),
      req('REQ-04', 'TECHNICAL_SKILL', 'MANDATORY', ['React']),
      req('REQ-05', 'TECHNICAL_SKILL', 'MANDATORY', ['React']),
    ]);
    const result = run(
      jd,
      makeAssessment(
        [
          evaluation('REQ-01', 'MATCHED', ['EV-01']),
          evaluation('REQ-02', 'NOT_EVIDENCED'),
          evaluation('REQ-03', 'NOT_EVIDENCED'),
          evaluation('REQ-04', 'MATCHED', ['EV-04']),
          evaluation('REQ-05', 'MATCHED', ['EV-05']),
        ],
        {
          evidenceMap: [
            reactEvidence,
            { ...reactEvidence, evidenceId: 'EV-04', requirementId: 'REQ-04' },
            { ...reactEvidence, evidenceId: 'EV-05', requirementId: 'REQ-05' },
          ],
        },
      ),
    );
    assert.equal(result.report.scoringMeta!.uncappedScore, 100);
    assert.equal(result.overallScore, 89);
    const [, appStep, eligibility] = result.report.requirementResults!;
    assert.equal(appStep!.matchStatus, 'NOT_APPLICABLE');
    assert.equal(appStep!.statusSource, 'RULE_NOT_APPLICABLE');
    assert.equal(eligibility!.excludedFromScore, true);
    assert.ok(
      result.report.insufficientDataWarnings.warnings.some((w) => w.includes('Verify eligibility')),
    );
  });

  it('resets NOT_APPLICABLE on an evaluative requirement to NOT_EVIDENCED', () => {
    const result = run(
      twoTechJd,
      makeAssessment([evaluation('REQ-01', 'NOT_APPLICABLE'), evaluation('REQ-02', 'NOT_MET')]),
    );
    const r1 = result.report.requirementResults![0]!;
    assert.equal(r1.matchStatus, 'NOT_EVIDENCED');
    assert.equal(r1.statusSource, 'RULE_OVERRIDE');
    assert.equal(result.overallScore, 0);
  });
});

describe('evidence grounding', () => {
  it('ignores evidence borrowed from another requirement', () => {
    const result = run(
      twoTechJd,
      makeAssessment([evaluation('REQ-01', 'MATCHED', ['EV-01']), evaluation('REQ-02', 'MATCHED', ['EV-01'])]),
    );
    const r2 = result.report.requirementResults![1]!;
    assert.equal(r2.matchStatus, 'NOT_EVIDENCED');
    assert.deepEqual(r2.evidenceIds, []);
    assert.ok(result.report.insufficientDataWarnings.warnings.some((w) => w.includes('different requirement')));
  });

  it('strips quotes that do not appear in the cited entity', () => {
    const result = run(
      twoTechJd,
      makeAssessment([evaluation('REQ-01', 'MATCHED', ['EV-01']), evaluation('REQ-02', 'NOT_MET')], {
        evidenceMap: [{ ...reactEvidence, quotedSnippet: 'Kubernetes cluster operations at scale' }],
      }),
    );
    assert.equal(result.report.evidenceMap.length, 0);
    assert.equal(result.report.requirementResults![0]!.statusSource, 'DOWNGRADED');
  });

  it('re-keys duplicated evidence IDs instead of treating them as fabricated', () => {
    const result = run(
      twoTechJd,
      makeAssessment([evaluation('REQ-01', 'MATCHED', ['EV-01']), evaluation('REQ-02', 'PARTIALLY_MATCHED', ['EV-01'])], {
        evidenceMap: [
          reactEvidence,
          {
            ...reactEvidence,
            requirementId: 'REQ-02',
            sourceType: 'PROJECT',
            sourceId: PROJECT_ID,
            quotedSnippet: 'Portfolio platform built with Nuxt',
          },
        ],
      }),
    );
    assert.deepEqual(
      result.report.evidenceMap.map((e) => e.evidenceId),
      ['EV-01', 'EV-01.2'],
    );
    assert.deepEqual(result.report.requirementResults![1]!.evidenceIds, ['EV-01.2']);
    assert.equal(result.report.requirementResults![1]!.matchStatus, 'PARTIALLY_MATCHED');
  });

  it('accepts near-verbatim snippets but rejects added technologies or numbers', () => {
    assert.ok(isSnippetGrounded('PostgreSQL with Prisma', 'Uses PostgreSQL with Prisma and R2'));
    assert.ok(isSnippetGrounded('Dev @ Acme (2024-01-01..2025-01-01)', 'Dev \n Acme \n 2024-01-01..2025-01-01'));
    assert.ok(!isSnippetGrounded('PostgreSQL with Prisma, Kubernetes and R2', 'Uses PostgreSQL with Prisma and R2'));
    assert.ok(!isSnippetGrounded('PostgreSQL with Prisma for 900 users', 'Uses PostgreSQL with Prisma for users'));
    assert.ok(!isSnippetGrounded('Kubernetes and Terraform', 'Uses PostgreSQL with Prisma'));
  });
});

describe('narrative reconciliation', () => {
  it('derives technical skill gaps from deterministic results and grounds overqualified names', () => {
    const result = run(
      twoTechJd,
      makeAssessment([evaluation('REQ-01', 'MATCHED', ['EV-01']), evaluation('REQ-02', 'NOT_MET')]),
    );
    assert.deepEqual(result.report.technicalSkillsGapAnalysis.matched, ['React']);
    assert.deepEqual(result.report.technicalSkillsGapAnalysis.missing, ['GraphQL']);
    // "Rust" is not in the snapshot; "React" is already matched.
    assert.deepEqual(result.report.technicalSkillsGapAnalysis.overqualified, []);
  });

  it('lowers an over-optimistic verdict and records the original', () => {
    const result = run(
      twoTechJd,
      makeAssessment([evaluation('REQ-01', 'NOT_MET'), evaluation('REQ-02', 'MATCHED', ['EV-01'])], {
        evidenceMap: [{ ...reactEvidence, requirementId: 'REQ-02' }],
      }),
    );
    assert.equal(result.report.applicationRecommendations.shouldApply, 'NOT_RECOMMENDED_YET');
    assert.equal(result.report.scoringMeta!.modelVerdict, 'STRONG_YES');
    assert.ok(result.report.scoringMeta!.verdictAdjustmentReason);
  });

  it('never raises the model verdict', () => {
    const outcome = reconcileVerdict({
      modelVerdict: 'STRETCH',
      overallScore: 95,
      mandatoryNotMetCount: 0,
      confidenceLevel: 'HIGH',
    });
    assert.equal(outcome.verdict, 'STRETCH');
    assert.equal(outcome.reason, null);
  });

  it('drops roadmap steps targeting already matched requirements and unknown reqIds', () => {
    const step = {
      skill: 'x',
      reason: 'r',
      priority: 'HIGH' as const,
      prerequisiteKnowledge: 'p',
      expectedOutcome: 'o',
      classification: 'CORE_FOR_JD' as const,
    };
    const result = run(
      twoTechJd,
      makeAssessment([evaluation('REQ-01', 'MATCHED', ['EV-01']), evaluation('REQ-02', 'NOT_MET')], {
        skillDevelopmentRoadmap: [
          { ...step, skill: 'React deep dive', relatedReqIds: ['REQ-01'], learningOrder: 1 },
          { ...step, skill: 'GraphQL', relatedReqIds: ['REQ-02', 'REQ-99'], learningOrder: 2 },
        ],
      }),
    );
    assert.deepEqual(
      result.report.skillDevelopmentRoadmap.map((s) => [s.skill, s.learningOrder, s.relatedReqIds]),
      [['GraphQL', 1, ['REQ-02']]],
    );
  });
});

describe('report binding', () => {
  it('stores the structured JD hash, engine version, and usedAiDigest in scoringMeta', () => {
    const result = run(
      twoTechJd,
      makeAssessment([evaluation('REQ-01', 'MATCHED', ['EV-01'])]),
      makeSnapshot(),
      true,
    );
    assert.equal(result.structuredJdHash, computeStructuredJdHash(twoTechJd));
    assert.equal(result.report.scoringMeta!.structuredJdHash, result.structuredJdHash);
    assert.equal(result.report.scoringMeta!.scoringEngineVersion, '3.2.0');
    assert.equal(result.report.scoringMeta!.usedAiDigest, true);
    const renumbered = makeJd([twoTechJd.requirements[1]!, twoTechJd.requirements[0]!]);
    assert.notEqual(computeStructuredJdHash(renumbered), result.structuredJdHash);
  });
});

describe('compact profile formatter', () => {
  it('exposes links, organization, DRAFT tags, long case studies, and the internship split', () => {
    const base = makeSnapshot();
    const project = base.projects[0]!;
    const snapshot = makeSnapshot({
      projects: [
        {
          ...project,
          organization: 'UIT',
          repoUrl: 'https://github.com/o/tara',
          status: 'DRAFT',
          description: `${'word '.repeat(600)}TAILFACT`,
        },
      ],
      experiences: [
        {
          id: '44444444-4444-4444-8444-444444444444',
          company: 'A',
          role: 'Software Engineering Intern',
          location: null,
          workMode: null,
          startDate: '2026-01-01',
          endDate: '2026-07-01',
          isCurrent: false,
          summary: '',
          achievements: [],
          techStack: [],
          status: 'PUBLISHED',
        },
      ],
    });
    const text = formatCompactProfileContext(snapshot, null, { now: new Date('2026-12-11T00:00:00Z') });
    for (const part of ['org: UIT', 'repo https://github.com/o/tara', '[DRAFT]', 'TAILFACT']) {
      assert.ok(text.includes(part), part);
    }
    assert.match(text, /internships 6 months, professional \(non-internship\) 0 months/);
  });

  it('adds a deterministic experience total and EXPIRED certification tags', () => {
    const snapshot = makeSnapshot({
      experiences: [
        {
          id: '44444444-4444-4444-8444-444444444444',
          company: 'A',
          role: 'Dev',
          location: null,
          workMode: null,
          startDate: '2024-01-01',
          endDate: '2025-01-01',
          isCurrent: false,
          summary: '',
          achievements: [],
          techStack: [],
          status: 'PUBLISHED',
        },
        {
          id: '55555555-5555-4555-8555-555555555555',
          company: 'B',
          role: 'Dev',
          location: null,
          workMode: null,
          startDate: '2024-07-01',
          endDate: '2025-07-01',
          isCurrent: false,
          summary: '',
          achievements: [],
          techStack: [],
          status: 'PUBLISHED',
        },
      ],
      certifications: [
        {
          id: '66666666-6666-4666-8666-666666666666',
          name: 'Cloud Cert',
          issuer: 'Vendor',
          issueDate: '2022-01-01',
          expiryDate: '2025-01-01',
          credentialId: null,
          credentialUrl: null,
          status: 'PUBLISHED',
        },
      ],
    });
    const text = formatCompactProfileContext(snapshot, null, { now: new Date('2026-12-11T00:00:00Z') });
    assert.match(text, /EXPERIENCE TOTAL .*1\.5 years \(18 months\) across 2 dated role\(s\)/);
    assert.match(text, /Cloud Cert — Vendor \(issued 2022-01-01, exp 2025-01-01, EXPIRED\)/);
  });
});

describe('strict scoring rules (engine 3.0)', () => {
  const NOW = new Date('2026-12-01T00:00:00Z');
  const skillRow = (id: string, name: string, proficiency: 'CORE' | 'EXPLORING') => ({
    id,
    name,
    category: 'Any',
    proficiency,
    featured: false,
    status: 'PUBLISHED' as const,
  });
  const experience = (role: string, startDate: string, endDate: string | null) => ({
    id: '44444444-4444-4444-8444-444444444444',
    company: 'Acme',
    role,
    location: null,
    workMode: null,
    startDate,
    endDate,
    isCurrent: false,
    summary: 'Built React dashboards.',
    achievements: [],
    techStack: ['React'],
    status: 'PUBLISHED' as const,
  });

  function evaluateOne(
    requirement: Partial<StructuredJd['requirements'][number]>,
    evidence: Partial<EvidenceItem>,
    snapshot = makeSnapshot(),
  ) {
    const result = buildDeterministicCompatibilityReport({
      structuredJd: makeJd([{ ...req('REQ-01', 'TECHNICAL_SKILL', 'MANDATORY'), ...requirement }]),
      assessment: makeAssessment([evaluation('REQ-01', 'MATCHED', ['EV-01'])], {
        evidenceMap: [{ ...reactEvidence, ...evidence }],
      }),
      snapshot,
      validSourceIds: validIds(snapshot),
      now: NOW,
    });
    return { result, row: result.report.requirementResults![0]! };
  }

  it('rejects a skill quote unrelated to the requirement', () => {
    const snapshot = makeSnapshot({ skills: [skillRow(SKILL_ID, 'Figma', 'CORE')] });
    const { row } = evaluateOne(
      { statement: 'Strong OOP and algorithms', keywords: ['OOP', 'Algorithms'], anyOfKeywords: [] },
      { quotedSnippet: 'Figma' },
      snapshot,
    );
    assert.equal(row.matchStatus, 'NOT_EVIDENCED');
    assert.equal(row.statusSource, 'RULE_CAPPED');
  });

  it('caps skills that are only listed or EXPLORING at PARTIALLY_MATCHED', () => {
    const listed = makeSnapshot({ skills: [skillRow(SKILL_ID, 'Kubernetes', 'CORE')] });
    const exploring = makeSnapshot({ skills: [skillRow(SKILL_ID, 'React', 'EXPLORING')] });
    assert.equal(
      evaluateOne({ statement: 'Kubernetes', keywords: ['Kubernetes'] }, { quotedSnippet: 'Kubernetes' }, listed).row
        .matchStatus,
      'PARTIALLY_MATCHED',
    );
    assert.equal(
      evaluateOne({ statement: 'Solid React', keywords: ['React'] }, {}, exploring).row.matchStatus,
      'PARTIALLY_MATCHED',
    );
    assert.equal(
      evaluateOne({ statement: 'Familiarity with React', keywords: ['React'] }, {}, exploring).row.matchStatus,
      'MATCHED',
    );
  });

  it('understands level and choice words in Vietnamese JDs', () => {
    const exploring = makeSnapshot({ skills: [skillRow(SKILL_ID, 'React', 'EXPLORING')] });
    const status = (statement: string) =>
      evaluateOne({ statement, keywords: ['React'] }, {}, exploring).row.matchStatus;
    assert.equal(status('Có hiểu biết cơ bản về React là một lợi thế.'), 'MATCHED');
    assert.equal(status('Có hiểu biết cơ bản về React là một lợi thế.'.normalize('NFD')), 'MATCHED');
    assert.equal(status('Sử dụng thành thạo React'), 'PARTIALLY_MATCHED');
    assert.equal(status('Kiến thức cơ bản vững về React'), 'PARTIALLY_MATCHED');
    assert.equal(
      evaluateOne({ statement: 'Có kiến thức về React hoặc Golang.', keywords: ['React', 'Golang'], anyOfKeywords: [] }, {}).row
        .matchStatus,
      'MATCHED',
    );
  });

  it('accepts one alternative of a plain "A, B, or C" list the extractor did not mark', () => {
    const status = (statement: string, keywords: string[]) =>
      evaluateOne({ statement, keywords, anyOfKeywords: [] }, {}).row.matchStatus;
    assert.equal(status('Familiar with Linux, React, or distributed systems', ['Linux', 'React', 'distributed systems']), 'MATCHED');
    assert.equal(status('React or Angular', ['React', 'Angular']), 'MATCHED');
    // Everything is still required when the list is not a plain alternative.
    assert.equal(status('Linux, React and distributed systems', ['Linux', 'React', 'distributed systems']), 'PARTIALLY_MATCHED');
    assert.equal(status('React and Docker or Podman', ['React', 'Docker', 'Podman']), 'PARTIALLY_MATCHED');
  });

  it('adds roadmap steps for gaps the model overrated and drops advice on met or unscored ones', () => {
    const step = {
      reason: 'r',
      priority: 'MEDIUM' as const,
      prerequisiteKnowledge: 'p',
      expectedOutcome: 'o',
      classification: 'SUPPORTING' as const,
      learningOrder: 1,
    };
    const snapshot = makeSnapshot();
    const { report } = buildDeterministicCompatibilityReport({
      structuredJd: makeJd([
        { ...req('REQ-01', 'TECHNICAL_SKILL', 'MANDATORY', ['React']), statement: 'React' },
        { ...req('REQ-02', 'TECHNICAL_SKILL', 'MANDATORY', ['React', 'Algorithms']), statement: 'React and algorithms' },
        { ...req('REQ-03', 'ELIGIBILITY_LOCATION', 'MANDATORY'), statement: 'Full-time', isEntryCondition: true },
      ]),
      assessment: makeAssessment(
        [
          evaluation('REQ-01', 'MATCHED', ['EV-01']),
          evaluation('REQ-02', 'MATCHED', ['EV-02']),
          evaluation('REQ-03', 'NOT_EVIDENCED'),
        ],
        {
          evidenceMap: [reactEvidence, { ...reactEvidence, evidenceId: 'EV-02', requirementId: 'REQ-02' }],
          skillDevelopmentRoadmap: [{ ...step, skill: 'React', relatedReqIds: ['REQ-01'] }],
          improvementRecommendations: ['[REQ-01] met', '[REQ-02] gap', '[REQ-03] availability', 'no reference'],
        },
      ),
      snapshot,
      validSourceIds: validIds(snapshot),
      now: NOW,
    });
    assert.deepEqual(
      report.skillDevelopmentRoadmap.map((s) => [s.skill, s.priority, s.relatedReqIds]),
      [['Algorithms', 'HIGH', ['REQ-02']]],
    );
    assert.deepEqual(report.improvementRecommendations, [
      '[REQ-02] gap',
      '[REQ-03] availability',
      'no reference',
    ]);
  });

  it('never lists unproven alternatives as matched or missing skills', () => {
    const { result, row } = evaluateOne(
      {
        statement: 'One frontend framework: React, Angular or Svelte',
        keywords: ['React', 'Angular', 'Svelte'],
        anyOfKeywords: ['React', 'Angular', 'Svelte'],
      },
      {},
    );
    assert.equal(row.matchStatus, 'MATCHED');
    assert.deepEqual(result.report.technicalSkillsGapAnalysis.matched, ['React']);
    assert.deepEqual(result.report.technicalSkillsGapAnalysis.missing, []);
  });

  it('checks minimum years against recorded, non-internship experience', () => {
    const at = (role: string, start: string, end: string) =>
      evaluateOne(
        { category: 'WORK_EXPERIENCE', statement: '2+ years of frontend experience', keywords: [] },
        {
          sourceType: 'EXPERIENCE',
          sourceId: '44444444-4444-4444-8444-444444444444',
          quotedSnippet: 'Built React dashboards',
        },
        makeSnapshot({ experiences: [experience(role, start, end)] }),
      ).row.matchStatus;
    assert.equal(at('Developer', '2024-01-01', '2026-06-01'), 'MATCHED');
    assert.equal(at('Developer', '2025-01-01', '2026-06-01'), 'PARTIALLY_MATCHED');
    assert.equal(at('Developer Intern', '2024-01-01', '2026-06-01'), 'PARTIALLY_MATCHED');
    assert.equal(at('Developer', '2026-01-01', '2026-06-01'), 'NOT_MET');
  });

  it('keeps "less than 2 years" out of the score and never assumes availability', () => {
    const gate = evaluateOne(
      { category: 'WORK_EXPERIENCE', statement: 'Less than 2 years of experience' },
      { sourceType: 'PROFILE', sourceId: PROFILE_ID, quotedSnippet: 'Full-stack developer' },
    );
    assert.equal(gate.row.excludedFromScore, true);
    assert.equal(gate.row.matchStatus, 'MATCHED');
    assert.equal(gate.row.statusSource, 'RULE_COMPUTED');
    const tooSenior = evaluateOne(
      { category: 'WORK_EXPERIENCE', statement: 'Less than 2 years of experience' },
      {},
      makeSnapshot({ experiences: [experience('Developer', '2022-01-01', '2026-01-01')] }),
    );
    assert.equal(tooSenior.row.matchStatus, 'NOT_MET');
    const availability = evaluateOne(
      { category: 'ELIGIBILITY_LOCATION', statement: 'Able to work full-time for 6 months', keywords: ['Full-time'] },
      { sourceType: 'PROFILE', sourceId: PROFILE_ID, quotedSnippet: 'Full-stack developer' },
    );
    assert.equal(availability.row.matchStatus, 'NOT_EVIDENCED');
    const location = evaluateOne(
      { category: 'ELIGIBILITY_LOCATION', statement: 'Based in HCMC' },
      { sourceType: 'PROFILE', sourceId: PROFILE_ID, quotedSnippet: 'Ho Chi Minh City' },
    );
    assert.equal(location.row.matchStatus, 'MATCHED');
  });

  it('scores only the best-fitting track', () => {
    const base = req('REQ-01', 'TECHNICAL_SKILL', 'MANDATORY', ['React']);
    const jd = makeJd([
      base,
      { ...base, reqId: 'REQ-02' },
      { ...base, reqId: 'REQ-03', track: 'Frontend' },
      { ...req('REQ-04', 'TECHNICAL_SKILL', 'MANDATORY', ['SwiftUI']), track: 'Mobile' },
    ]);
    const ids = ['REQ-01', 'REQ-02', 'REQ-03'];
    const result = run(
      jd,
      makeAssessment(
        [...ids.map((id, i) => evaluation(id, 'MATCHED', [`EV-0${i + 1}`])), evaluation('REQ-04', 'NOT_EVIDENCED')],
        { evidenceMap: ids.map((id, i) => ({ ...reactEvidence, evidenceId: `EV-0${i + 1}`, requirementId: id })) },
      ),
    );
    assert.equal(result.overallScore, 100);
    assert.equal(result.report.scoringMeta!.selectedTrack, 'Frontend');
    assert.equal(result.report.requirementResults![3]!.statusSource, 'OTHER_TRACK');
  });

  it('limits score, verdict and prose when a mandatory requirement has no proof', () => {
    const jd = makeJd(['REQ-01', 'REQ-02', 'REQ-03', 'REQ-04', 'REQ-05', 'REQ-06'].map((id) =>
      req(id, 'TECHNICAL_SKILL', 'MANDATORY', [id === 'REQ-06' ? 'Kafka' : 'React']),
    ));
    const ok = ['REQ-01', 'REQ-02', 'REQ-03', 'REQ-04', 'REQ-05'];
    const result = run(
      jd,
      makeAssessment([...ok.map((id, i) => evaluation(id, 'MATCHED', [`EV-0${i + 1}`])), evaluation('REQ-06', 'NOT_EVIDENCED')], {
        evidenceMap: ok.map((id, i) => ({ ...reactEvidence, evidenceId: `EV-0${i + 1}`, requirementId: id })),
        strengths: ['No reference at all', '[EV-01] React'],
      }),
    );
    assert.equal(result.overallScore, 79);
    assert.equal(result.report.scoringMeta!.uncappedScore, 83);
    assert.equal(result.report.applicationRecommendations.shouldApply, 'YES_WITH_TAILORING');
    assert.deepEqual(result.report.strengths, ['[EV-01] React']);
    assert.ok(result.report.weaknesses.some((w) => w.includes('REQ-06')));
    assert.notEqual(result.report.executiveSummary.verdict, 'v');
  });

  it('reserves 90+ for HIGH confidence and flags fallback-model runs', () => {
    const ids = ['REQ-01', 'REQ-02', 'REQ-03'];
    const snapshot = makeSnapshot();
    const build = (fallbackFromModel?: string) =>
      buildDeterministicCompatibilityReport({
        structuredJd: makeJd(ids.map((id) => req(id, 'TECHNICAL_SKILL', 'MANDATORY', ['React']))),
        assessment: makeAssessment(ids.map((id, i) => evaluation(id, 'MATCHED', [`EV-0${i + 1}`])), {
          evidenceMap: ids.map((id, i) => ({ ...reactEvidence, evidenceId: `EV-0${i + 1}`, requirementId: id })),
        }),
        snapshot,
        validSourceIds: validIds(snapshot),
        evaluator: { model: 'lite', fallbackFromModel },
      });
    assert.equal(build().overallScore, 100);
    const fallback = build('pro');
    assert.equal(fallback.overallScore, 89);
    assert.equal(fallback.confidenceLevel, 'MEDIUM');
    assert.ok(fallback.report.insufficientDataWarnings.warnings.some((w) => w.includes('fallback')));
  });

  it('gives a single-item category only half of its base weight', () => {
    const ids = ['REQ-01', 'REQ-02', 'REQ-03', 'REQ-04'];
    const jd = makeJd([
      ...ids.slice(0, 3).map((id) => req(id, 'TECHNICAL_SKILL', 'MANDATORY', ['React'])),
      req('REQ-04', 'PROJECT_EXPERIENCE', 'MANDATORY'),
    ]);
    const result = run(jd, makeAssessment(ids.map((id) => evaluation(id, 'NOT_EVIDENCED'))));
    const weight = (category: string) =>
      result.categoryScores.find((c) => c.category === category)!.weightEffective;
    assert.equal(weight('TECHNICAL_SKILLS'), 0.7778);
    assert.equal(weight('PROJECT_EXPERIENCE'), 0.2222);
  });
});
