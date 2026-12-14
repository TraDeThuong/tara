/**
 * Database integration tests for Portfolio & Journal revision/publish/cache behavior
 * and evidence-backed Operating Principles (Stage 5, Step 5.3 + DEC-061).
 * Opt-in via RUN_DB_TESTS=1 (`pnpm --filter api test:db`).
 *
 * Uses throwaway `USER` accounts so real `OWNER` portfolio/journal data is untouched.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';

const RUN = process.env.RUN_DB_TESTS === '1';

type Services = {
  prisma: typeof import('../../shared/db/prisma.js').prisma;
  journal: typeof import('../journal/journal.service.js');
  journalCache: typeof import('../journal/journal.cache.js');
  revisions: typeof import('./revision.service.js');
};

describe('portfolio & journal DB integration', { skip: RUN ? false : 'set RUN_DB_TESTS=1 to run' }, () => {
  let s: Services;
  let ownerId = '';
  let otherOwnerId = '';

  before(async () => {
    s = {
      prisma: (await import('../../shared/db/prisma.js')).prisma,
      journal: await import('../journal/journal.service.js'),
      journalCache: await import('../journal/journal.cache.js'),
      revisions: await import('./revision.service.js'),
    };
    const [userA, userB] = await Promise.all([
      s.prisma.user.create({
        data: {
          email: `it-pj-${randomUUID()}@example.test`,
          passwordHash: 'not-a-real-hash',
          name: 'Portfolio Journal IT',
          role: 'USER',
        },
      }),
      s.prisma.user.create({
        data: {
          email: `it-pj-other-${randomUUID()}@example.test`,
          passwordHash: 'not-a-real-hash',
          name: 'Other Owner IT',
          role: 'USER',
        },
      }),
    ]);
    ownerId = userA.id;
    otherOwnerId = userB.id;
  });

  after(async () => {
    if (!s) return;
    if (ownerId) {
      s.journalCache.invalidatePublicJournalCache(ownerId);
    }
    if (otherOwnerId) {
      s.journalCache.invalidatePublicJournalCache(otherOwnerId);
    }
    const idsToDelete = [ownerId, otherOwnerId].filter(Boolean);
    if (idsToDelete.length > 0) {
      await s.prisma.user.deleteMany({ where: { id: { in: idsToDelete } } });
    }
    await s.prisma.$disconnect();
  });

  it('preserves first publishedAt across unpublish/re-publish, records revisions, and invalidates cache', async () => {
    const cacheKey = s.journalCache.getPublicJournalCacheKey(ownerId);
    s.journalCache.publicJournalCache.set(cacheKey, {
      journalProfile: null,
      posts: [],
    });

    const slug = `it-journal-${randomUUID().slice(0, 8)}`;
    const draft = await s.journal.createAdminJournalPost(ownerId, {
      kind: 'ARTICLE',
      title: 'Initial Draft',
      slug,
      excerpt: 'Short excerpt for test',
      content: 'Content paragraph for testing reading time and revisions.',
      category: 'Engineering',
      coverImageId: null,
      featured: false,
      status: 'DRAFT',
      projectEvidences: [],
      experienceEvidences: [],
    });
    assert.equal(draft.publishedAt, null);
    assert.equal(s.journalCache.publicJournalCache.get(cacheKey), undefined);

    s.journalCache.publicJournalCache.set(cacheKey, { journalProfile: null, posts: [] });
    const published = await s.journal.updateAdminJournalPost(ownerId, draft.id, {
      status: 'PUBLISHED',
    });
    assert.ok(published.publishedAt);
    assert.equal(s.journalCache.publicJournalCache.get(cacheKey), undefined);

    const unpublished = await s.journal.updateAdminJournalPost(ownerId, draft.id, {
      status: 'DRAFT',
    });
    assert.equal(unpublished.publishedAt, published.publishedAt);

    const republished = await s.journal.updateAdminJournalPost(ownerId, draft.id, {
      status: 'PUBLISHED',
    });
    assert.equal(republished.publishedAt, published.publishedAt);

    const revisions = await s.revisions.listPortfolioRevisions(ownerId, {
      entityType: 'JOURNAL_POST',
      page: 1,
      limit: 20,
    });
    const actions = revisions.items.map((r) => r.action);
    assert.deepEqual(actions, ['PUBLISHED', 'UNPUBLISHED', 'PUBLISHED', 'CREATED']);

    await s.journal.deleteAdminJournalPost(ownerId, draft.id);
    const afterDelete = await s.revisions.listPortfolioRevisions(ownerId, {
      entityType: 'JOURNAL_POST',
      page: 1,
      limit: 20,
    });
    assert.equal(afterDelete.items[0]!.action, 'DELETED');
  });

  it('supports PRINCIPLE posts with published-only evidence filtering, principle linking, cleanup, and tenant isolation', async () => {
    const [pubProject, draftProject, pubExp, foreignProject, foreignExp] = await Promise.all([
      s.prisma.project.create({
        data: {
          ownerId,
          title: 'Published Proof Project',
          slug: `pub-proj-${randomUUID().slice(0, 8)}`,
          summary: 'Published project summary',
          description: 'Published project description',
          techStack: ['TypeScript', 'PostgreSQL'],
          status: 'PUBLISHED',
        },
      }),
      s.prisma.project.create({
        data: {
          ownerId,
          title: 'Draft Secret Project',
          slug: `draft-proj-${randomUUID().slice(0, 8)}`,
          summary: 'Draft project summary',
          description: 'Draft project description',
          techStack: ['Go'],
          status: 'DRAFT',
        },
      }),
      s.prisma.workExperience.create({
        data: {
          ownerId,
          company: 'Acme Engineering',
          role: 'Senior Engineer',
          startDate: new Date('2024-01-01T00:00:00.000Z'),
          isCurrent: true,
          summary: 'Led architecture work',
          achievements: ['Reduced latency'],
          techStack: ['Node.js', 'Redis'],
          status: 'PUBLISHED',
        },
      }),
      s.prisma.project.create({
        data: {
          ownerId: otherOwnerId,
          title: 'Foreign Project',
          slug: `foreign-proj-${randomUUID().slice(0, 8)}`,
          summary: 'Foreign',
          description: 'Foreign',
          techStack: [],
          status: 'PUBLISHED',
        },
      }),
      s.prisma.workExperience.create({
        data: {
          ownerId: otherOwnerId,
          company: 'Foreign Corp',
          role: 'Engineer',
          startDate: new Date('2024-01-01T00:00:00.000Z'),
          isCurrent: true,
          summary: 'Foreign',
          achievements: [],
          techStack: [],
          status: 'PUBLISHED',
        },
      }),
    ]);

    const articleSlug = `regular-article-${randomUUID().slice(0, 8)}`;
    const articlePost = await s.journal.createAdminJournalPost(ownerId, {
      kind: 'ARTICLE',
      title: 'Regular Article',
      slug: articleSlug,
      excerpt: 'Regular article excerpt',
      content: 'Regular article markdown.',
      category: 'Engineering',
      coverImageId: null,
      featured: false,
      status: 'PUBLISHED',
      projectEvidences: [],
      experienceEvidences: [],
    });

    const principleSlug = `principle-clarity-${randomUUID().slice(0, 8)}`;
    const principlePost = await s.journal.createAdminJournalPost(ownerId, {
      kind: 'PRINCIPLE',
      title: 'Architecture Before Hype',
      slug: principleSlug,
      excerpt: 'How clear boundaries beat premature complexity.',
      content: 'Detailed case study proving clarity in production.',
      category: 'Principles',
      coverImageId: null,
      featured: false,
      status: 'PUBLISHED',
      projectEvidences: [
        { id: pubProject.id, note: 'Used 3-phase TX for strict consistency.' },
        { id: draftProject.id, note: 'Draft project note should stay hidden publicly.' },
      ],
      experienceEvidences: [
        { id: pubExp.id, note: 'Consolidated 4 services into 1 modular API.' },
      ],
    });

    assert.equal(principlePost.projectEvidences.length, 2);
    assert.equal(principlePost.experienceEvidences.length, 1);

    await s.journal.upsertAdminJournalProfile(ownerId, {
      headline: 'Behind the Systems',
      subheadline: 'Proof-driven principles',
      storyMarkdown: 'Story markdown',
      values: [
        {
          code: '01 / CLARITY',
          title: 'Architecture Before Hype',
          description: 'Clear boundaries over premature complexity.',
          postId: principlePost.id,
        },
      ],
      futureMarkdown: 'Future markdown',
      horizons: [
        {
          phase: 'NOW',
          title: 'Core Systems',
          summary: 'Shipping reliable APIs.',
          focusAreas: ['TypeScript'],
        },
        {
          phase: 'NEXT',
          title: 'AI Engineering',
          summary: 'Grounded LLM systems.',
          focusAreas: ['Evaluations'],
        },
      ],
      isPublished: true,
    });

    // Public journal excludes PRINCIPLE posts from articles feed, but hydrates linkedPost with PUBLISHED evidence counts only
    const publicJournal = await s.journal.getPublicJournalForOwner(ownerId);
    assert.equal(publicJournal.posts.length, 1);
    assert.equal(publicJournal.posts[0]!.id, articlePost.id);
    const linked = publicJournal.journalProfile?.values[0]?.linkedPost;
    assert.ok(linked);
    assert.equal(linked.slug, principleSlug);
    assert.equal(linked.projectEvidenceCount, 1);
    assert.equal(linked.experienceEvidenceCount, 1);

    // Public detail hides DRAFT project evidence and includes linkedPrinciple context
    const detail = await s.journal.getPublicJournalPostBySlugForOwner(ownerId, principleSlug);
    assert.equal(detail.linkedPrinciple?.code, '01 / CLARITY');
    assert.equal(detail.post.projectEvidences.length, 1);
    assert.equal(detail.post.projectEvidences[0]!.projectId, pubProject.id);
    assert.equal(detail.post.experienceEvidences.length, 1);
    assert.equal(detail.nextPost, null);

    // Unpublishing principle post hides postId & linkedPost on public journal
    await s.journal.updateAdminJournalPost(ownerId, principlePost.id, { status: 'DRAFT' });
    const afterUnpublish = await s.journal.getPublicJournalForOwner(ownerId);
    assert.equal(afterUnpublish.journalProfile?.values[0]?.postId, null);
    assert.equal(afterUnpublish.journalProfile?.values[0]?.linkedPost, null);

    // Tenant isolation checks: foreign project, foreign experience, foreign post link
    await assert.rejects(
      () =>
        s.journal.createAdminJournalPost(ownerId, {
          kind: 'PRINCIPLE',
          title: 'Foreign Link Attempt',
          slug: `foreign-attempt-${randomUUID().slice(0, 8)}`,
          excerpt: 'Should fail',
          content: 'Should fail',
          category: 'Principles',
          coverImageId: null,
          featured: false,
          status: 'DRAFT',
          projectEvidences: [{ id: foreignProject.id, note: null }],
          experienceEvidences: [],
        }),
      (err: unknown) => (err as { code?: string }).code === 'PROJECT_NOT_FOUND',
    );

    await assert.rejects(
      () =>
        s.journal.updateAdminJournalPost(ownerId, principlePost.id, {
          experienceEvidences: [{ id: foreignExp.id, note: null }],
        }),
      (err: unknown) => (err as { code?: string }).code === 'WORK_EXPERIENCE_NOT_FOUND',
    );

    await assert.rejects(
      () =>
        s.journal.upsertAdminJournalProfile(otherOwnerId, {
          headline: 'Foreign Profile',
          subheadline: null,
          storyMarkdown: 'Story',
          values: [
            {
              code: '01 / STEAL',
              title: 'Hijack',
              description: 'Should fail',
              postId: principlePost.id,
            },
          ],
          futureMarkdown: 'Future',
          horizons: [
            { phase: 'NOW', title: 'Now', summary: 'Now', focusAreas: ['TS'] },
            { phase: 'NEXT', title: 'Next', summary: 'Next', focusAreas: ['AI'] },
          ],
          isPublished: true,
        }),
      (err: unknown) => (err as { code?: string }).code === 'JOURNAL_POST_NOT_FOUND',
    );

    // Deleting principle post clears postId from JournalProfile.valuesJson
    await s.journal.deleteAdminJournalPost(ownerId, principlePost.id);
    const adminProfileAfterDelete = await s.journal.getAdminJournalProfile(ownerId);
    assert.equal(adminProfileAfterDelete?.values[0]?.postId, null);
  });
});
