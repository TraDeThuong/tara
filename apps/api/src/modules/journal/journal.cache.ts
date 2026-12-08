import type { PublicJournalData } from '@tara/contracts';
import { MemoryCache } from '../../shared/cache/memory-cache.js';

const PUBLIC_JOURNAL_CACHE_PREFIX = 'public-journal:';
const PUBLIC_JOURNAL_TTL_MS = 5 * 60 * 1000;

export const publicJournalCache = new MemoryCache<PublicJournalData>(PUBLIC_JOURNAL_TTL_MS);

export function getPublicJournalCacheKey(ownerId: string): string {
  return `${PUBLIC_JOURNAL_CACHE_PREFIX}${ownerId}`;
}

export function invalidatePublicJournalCache(ownerId?: string): void {
  if (ownerId) {
    publicJournalCache.invalidate(getPublicJournalCacheKey(ownerId));
    return;
  }
  publicJournalCache.invalidateByPrefix(PUBLIC_JOURNAL_CACHE_PREFIX);
}
