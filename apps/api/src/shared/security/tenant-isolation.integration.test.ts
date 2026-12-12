/**
 * Cross-module tenant isolation, auth session rotation, and published-only boundary
 * tests (Stage 5, Step 5.1). Opt-in because they need PostgreSQL:
 *
 *   pnpm --filter api test:db      (sets RUN_DB_TESTS=1)
 *
 * Each run creates two throwaway `USER` accounts (never `OWNER`, so public endpoints that
 * resolve the single owner are unaffected) and cascade-deletes them at the end.
 * No R2 or LLM call is made: every cross-owner request must fail with 404 before any
 * external I/O, and published fixtures are inserted directly so no insights job is scheduled.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';

const RUN = process.env.RUN_DB_TESTS === '1';

type Services = {
  prisma: typeof import('../db/prisma.js').prisma;
  env: typeof import('../config/env.js').env;
  AppError: typeof import('../errors/app-error.js').AppError;
  auth: typeof import('../../modules/auth/auth.service.js');
  password: typeof import('../../modules/auth/password.js');
  contact: typeof import('../../modules/contact/contact.service.js');
  journal: typeof import('../../modules/journal/journal.service.js');
  media: typeof import('../../modules/media/media.service.js');
  insights: typeof import('../../modules/insights/insights.service.js');
  published: typeof import('../../modules/insights/published-snapshot.port.js');
  createApp: typeof import('../../app.js').createApp;
};

describe('tenant isolation & security boundaries (DB)', { skip: RUN ? false : 'set RUN_DB_TESTS=1 to run' }, () => {
  let s: Services;
  let ownerA = '';
  let ownerB = '';
  const emailA = `it-sec-a-${randomUUID()}@example.test`;
  const emailB = `it-sec-b-${randomUUID()}@example.test`;
  const passwordA = 'integration-password-a-1';
  const passwordB = 'integration-password-b-1';

  async function expectNotFound(promise: Promise<unknown>, code: string) {
    await assert.rejects(promise, (err) => {
      assert.ok(err instanceof s.AppError, String(err));
      assert.equal(err.statusCode, 404);
      assert.equal(err.code, code);
      return true;
    });
  }

  async function createUser(email: string, password: string, label: string): Promise<string> {
    const user = await s.prisma.user.create({
      data: {
        email,
        passwordHash: await s.password.hashPassword(password),
        name: `Security ${label}`,
        role: 'USER',
      },
    });
    return user.id;
  }

  before(async () => {
    await import('../openapi/extend-zod.js');
    s = {
      prisma: (await import('../db/prisma.js')).prisma,
      env: (await import('../config/env.js')).env,
      AppError: (await import('../errors/app-error.js')).AppError,
      auth: await import('../../modules/auth/auth.service.js'),
      password: await import('../../modules/auth/password.js'),
      contact: await import('../../modules/contact/contact.service.js'),
      journal: await import('../../modules/journal/journal.service.js'),
      media: await import('../../modules/media/media.service.js'),
      insights: await import('../../modules/insights/insights.service.js'),
      published: await import('../../modules/insights/published-snapshot.port.js'),
      createApp: (await import('../../app.js')).createApp,
    };
    ownerA = await createUser(emailA, passwordA, 'A');
    ownerB = await createUser(emailB, passwordB, 'B');
  });

  after(async () => {
    if (!s) return;
    await s.prisma.user.deleteMany({ where: { id: { in: [ownerA, ownerB].filter(Boolean) } } });
    await s.prisma.$disconnect();
  });

  it('contact inbox: another owner cannot read, mark, list, or delete messages', async () => {
    const message = await s.prisma.contactMessage.create({
      data: {
        ownerId: ownerA,
        senderName: 'Recruiter',
        senderEmail: 'recruiter@example.test',
        subject: 'Hello',
        message: 'Private message for owner A.',
      },
    });

    await expectNotFound(s.contact.getAdminContactMessage(ownerB, message.id), 'CONTACT_MESSAGE_NOT_FOUND');
    await expectNotFound(s.contact.markAdminContactRead(ownerB, message.id, true), 'CONTACT_MESSAGE_NOT_FOUND');
    await expectNotFound(s.contact.deleteAdminContactMessage(ownerB, message.id), 'CONTACT_MESSAGE_NOT_FOUND');
    const list = await s.contact.listAdminContactMessages(ownerB, { page: 1, limit: 20 });
    assert.equal(list.items.length, 0);

    const stillUnread = await s.prisma.contactMessage.findUniqueOrThrow({ where: { id: message.id } });
    assert.equal(stillUnread.isRead, false);
  });

  it('journal: another owner cannot read, update, list, or delete posts', async () => {
    const post = await s.prisma.journalPost.create({
      data: {
        ownerId: ownerA,
        title: 'Owner A draft',
        slug: `owner-a-draft-${randomUUID().slice(0, 8)}`,
        excerpt: 'Draft excerpt',
        content: 'Draft content',
        category: 'Engineering',
        status: 'DRAFT',
      },
    });

    await expectNotFound(s.journal.getAdminJournalPostById(ownerB, post.id), 'JOURNAL_POST_NOT_FOUND');
    await expectNotFound(
      s.journal.updateAdminJournalPost(ownerB, post.id, { title: 'Hijacked' }),
      'JOURNAL_POST_NOT_FOUND',
    );
    await expectNotFound(s.journal.deleteAdminJournalPost(ownerB, post.id), 'JOURNAL_POST_NOT_FOUND');
    assert.equal((await s.journal.listAdminJournalPosts(ownerB)).length, 0);

    const unchanged = await s.prisma.journalPost.findUniqueOrThrow({ where: { id: post.id } });
    assert.equal(unchanged.title, 'Owner A draft');
  });

  it('media: another owner cannot delete an asset (404 before any R2 call)', async () => {
    const asset = await s.prisma.mediaAsset.create({
      data: {
        ownerId: ownerA,
        storageKey: `it-security/${randomUUID()}.png`,
        publicUrl: 'https://example.test/it-security.png',
        mimeType: 'image/png',
        sizeBytes: 1024,
        purpose: 'AVATAR',
        status: 'PENDING',
      },
    });

    await expectNotFound(s.media.deleteMediaAsset(ownerB, asset.id), 'MEDIA_NOT_FOUND');
    assert.ok(await s.prisma.mediaAsset.findUnique({ where: { id: asset.id } }));
  });

  it('insights: another owner cannot read assessments or history', async () => {
    const assessment = await s.prisma.portfolioAssessment.create({
      data: {
        ownerId: ownerA,
        publishedSnapshotHash: randomUUID(),
        schemaVersion: '1.0.0',
        promptVersion: 'test',
        status: 'READY',
        triggerSource: 'MANUAL',
        overallScore: 70,
        completenessScore: 60,
        aiReadinessScore: 75,
        deterministicMetricsJson: {},
      },
    });

    await expectNotFound(
      s.insights.getAssessmentById(ownerB, assessment.id),
      'PORTFOLIO_ASSESSMENT_NOT_FOUND',
    );
    assert.equal((await s.insights.listInsightsHistory(ownerB, 10)).length, 0);
  });

  it('portfolio HTTP: an authenticated foreign session gets 404 on every skill/project operation', async () => {
    const skill = await s.prisma.skill.create({
      data: { ownerId: ownerA, name: `Vue-${randomUUID().slice(0, 6)}`, category: 'Frontend', proficiency: 'CORE', status: 'PUBLISHED' },
    });
    const project = await s.prisma.project.create({
      data: {
        ownerId: ownerA,
        title: 'Owner A project',
        slug: `owner-a-project-${randomUUID().slice(0, 8)}`,
        summary: 'Summary',
        description: 'Description',
        contributions: [],
        techStack: ['Vue'],
        status: 'DRAFT',
      },
    });

    const session = await s.auth.loginWithPassword({ email: emailB, password: passwordB });
    const server: Server = s.createApp().listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const { port } = server.address() as AddressInfo;
    const headers = {
      Cookie: `${s.env.SESSION_COOKIE_NAME}=${session.rawToken}`,
      Origin: s.env.WEB_ORIGIN,
      'Content-Type': 'application/json',
    };
    const call = (method: string, path: string, body?: unknown) =>
      fetch(`http://127.0.0.1:${port}/api/v1/admin${path}`, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      }).then((response) => response.status);

    try {
      assert.equal(await call('PATCH', `/skills/${skill.id}`, { name: 'Hijacked' }), 404);
      assert.equal(await call('DELETE', `/skills/${skill.id}`), 404);
      assert.equal(await call('GET', `/projects/${project.id}`), 404);
      assert.equal(await call('PATCH', `/projects/${project.id}`, { title: 'Hijacked' }), 404);
      assert.equal(await call('DELETE', `/projects/${project.id}`), 404);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }

    const skillAfter = await s.prisma.skill.findUniqueOrThrow({ where: { id: skill.id } });
    const projectAfter = await s.prisma.project.findUniqueOrThrow({ where: { id: project.id } });
    assert.equal(skillAfter.name, skill.name);
    assert.equal(projectAfter.title, 'Owner A project');
  });

  it('auth: changing the password revokes every session and the old password', async () => {
    const first = await s.auth.loginWithPassword({ email: emailA, password: passwordA });
    const second = await s.auth.loginWithPassword({ email: emailA, password: passwordA });
    const newPassword = 'integration-password-a-rotated';

    const rotated = await s.auth.changePassword({
      userId: ownerA,
      currentPassword: passwordA,
      newPassword,
    });

    assert.equal(await s.auth.getSessionByToken(first.rawToken), null);
    assert.equal(await s.auth.getSessionByToken(second.rawToken), null);
    assert.equal((await s.auth.getSessionByToken(rotated.rawToken))?.user.id, ownerA);

    await assert.rejects(s.auth.loginWithPassword({ email: emailA, password: passwordA }), (err) => {
      assert.ok(err instanceof s.AppError);
      assert.equal(err.statusCode, 401);
      return true;
    });
    const relogin = await s.auth.loginWithPassword({ email: emailA, password: newPassword });
    assert.equal(relogin.user.id, ownerA);
  });

  it('published snapshot: DRAFT skills, projects, and journal posts are never included', async () => {
    const suffix = randomUUID().slice(0, 8);
    const [publishedSkill, draftSkill] = await Promise.all([
      s.prisma.skill.create({ data: { ownerId: ownerA, name: `Pub-${suffix}`, category: 'Backend', proficiency: 'CORE', status: 'PUBLISHED' } }),
      s.prisma.skill.create({ data: { ownerId: ownerA, name: `Draft-${suffix}`, category: 'Backend', proficiency: 'EXPLORING', status: 'DRAFT' } }),
    ]);
    const [publishedProject, draftProject] = await Promise.all(
      (['PUBLISHED', 'DRAFT'] as const).map((status) =>
        s.prisma.project.create({
          data: {
            ownerId: ownerA,
            title: `${status} project`,
            slug: `${status.toLowerCase()}-project-${suffix}`,
            summary: 'Summary',
            description: 'Description',
            contributions: [],
            techStack: [],
            status,
          },
        }),
      ),
    );
    const [publishedPost, draftPost] = await Promise.all(
      (['PUBLISHED', 'DRAFT'] as const).map((status) =>
        s.prisma.journalPost.create({
          data: {
            ownerId: ownerA,
            title: `${status} post`,
            slug: `${status.toLowerCase()}-post-${suffix}`,
            excerpt: 'Excerpt',
            content: 'Content',
            category: 'Engineering',
            status,
            publishedAt: status === 'PUBLISHED' ? new Date() : null,
          },
        }),
      ),
    );

    const { snapshot, validSourceIds } = await s.published.getOwnerPublishedSnapshot(ownerA);
    const ids = new Set([
      ...snapshot.skills.map((x) => x.id),
      ...snapshot.projects.map((x) => x.id),
      ...snapshot.journalPosts.map((x) => x.id),
    ]);

    for (const published of [publishedSkill, publishedProject!, publishedPost!]) {
      assert.ok(ids.has(published.id), `missing published ${published.id}`);
    }
    for (const draft of [draftSkill, draftProject!, draftPost!]) {
      assert.ok(!ids.has(draft.id), `DRAFT ${draft.id} leaked into the published snapshot`);
      assert.ok(!validSourceIds.has(draft.id));
    }
  });
});
