import { logger } from '../logging/logger.js';

export type PortfolioPublishedChangeListener = (ownerId: string) => void;

const listeners = new Set<PortfolioPublishedChangeListener>();

/**
 * Register a listener invoked after a committed Portfolio mutation that affects
 * published content (used by Career AI to refresh ProfileAiDigest without tight coupling).
 */
export function onPortfolioPublishedChange(
  listener: PortfolioPublishedChangeListener,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitPortfolioPublishedChange(ownerId: string): void {
  for (const listener of listeners) {
    try {
      listener(ownerId);
    } catch (err) {
      logger.warn({ err, ownerId }, 'Portfolio published change listener failed');
    }
  }
}
