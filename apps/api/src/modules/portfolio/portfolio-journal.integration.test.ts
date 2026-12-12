/**
 * Database integration tests for Portfolio & Journal revision/publish/cache behavior
 * (Stage 5, Step 5.3). Opt-in via RUN_DB_TESTS=1 (`pnpm --filter api test:db`).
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

  before(async () => {
    s = {
      prisma: (await import('../../shared/db/prisma.js')).prisma,
      journal: await import('../journal/journal.service.js'),
      journalCache: await import('../journal/journal.cache.js'),
      revisions: await import('./revision.service.js'),
    };
    const user = await s.prisma.user.create({
      data: {
        email: `it-pj-${randomUUID()}@example.test`,
        passwordHash: 'not-a-real-hash',
        name: 'Portfolio Journal IT',
        role: 'USER',
      },
    });
    ownerId = user.id;
  });

  after(async () => {
    if (!s) return;
    if (ownerId) {
      s.journalCache.invalidatePublicJournalCache(ownerId);
      await s.prisma.user.deleteMany({ where: { id: ownerId } });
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
      title: 'Initial Draft',
      slug,
      excerpt: 'Short excerpt for test',
      content: 'Content paragraph for testing reading time and revisions.',
      category: 'Engineering',
      coverImageId: null,
      featured: false,
      status: 'DRAFT',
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
});
