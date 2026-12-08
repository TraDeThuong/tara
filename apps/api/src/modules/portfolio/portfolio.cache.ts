import type { PublicPortfolioData } from '@tara/contracts';
import { MemoryCache } from '../../shared/cache/memory-cache.js';

const PUBLIC_PORTFOLIO_CACHE_PREFIX = 'public-portfolio:';
const PUBLIC_PORTFOLIO_TTL_MS = 5 * 60 * 1000;

export const publicPortfolioCache = new MemoryCache<PublicPortfolioData>(
  PUBLIC_PORTFOLIO_TTL_MS,
);

export function getPublicPortfolioCacheKey(ownerId: string): string {
  return `${PUBLIC_PORTFOLIO_CACHE_PREFIX}${ownerId}`;
}

export function invalidatePublicPortfolioCache(ownerId?: string): void {
  if (ownerId) {
    publicPortfolioCache.invalidate(getPublicPortfolioCacheKey(ownerId));
    return;
  }
  publicPortfolioCache.invalidateByPrefix(PUBLIC_PORTFOLIO_CACHE_PREFIX);
}
