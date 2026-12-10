import crypto from 'node:crypto';
import { JD_MAX_CHARS } from '@tara/contracts';
import { AppError } from '../../../shared/errors/app-error.js';

/**
 * Normalize raw JD text by removing non-printable control characters (keeping \n and \t),
 * unifying line endings, collapsing excessive whitespace, and trimming edges.
 */
export function normalizeJdText(raw: string): string {
  const withoutControlChars = raw
    .replace(/\u0000/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  return withoutControlChars
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function computeContentHash(normalizedText: string): string {
  return crypto.createHash('sha256').update(normalizedText, 'utf8').digest('hex');
}

export function assertValidNormalizedJd(normalizedText: string): void {
  if (!normalizedText || normalizedText.length === 0) {
    throw AppError.badRequest(
      'VALIDATION_ERROR',
      'Job description text cannot be empty after normalization.',
    );
  }
  if (normalizedText.length > JD_MAX_CHARS) {
    throw AppError.badRequest(
      'VALIDATION_ERROR',
      `Job description exceeds maximum length of ${JD_MAX_CHARS} characters.`,
      { length: normalizedText.length, maxChars: JD_MAX_CHARS },
    );
  }
}
