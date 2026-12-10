import type { JdSourceType } from '@tara/contracts';

export interface JdQualityReport {
  warnings: string[];
  charCount: number;
  wordCount: number;
  garbledRatio: number;
  recommendedStatus: 'READY' | 'NEEDS_REVIEW';
}

const MIN_RECOMMENDED_CHARS = 150;
const MAX_GARBLED_RATIO = 0.05;

const BOILERPLATE_PATTERNS = [
  /accept (all )?cookies/i,
  /privacy policy/i,
  /terms of (service|use)/i,
  /sign in to apply/i,
  /create (job )?alert/i,
  /skip to (main )?content/i,
];

function computeGarbledRatio(text: string): number {
  if (text.length === 0) return 0;
  let suspectCount = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    // Replacement char U+FFFD or Private Use Area glyphs common in broken PDF font maps
    if (code === 0xfffd || (code >= 0xe000 && code <= 0xf8ff)) {
      suspectCount += 1;
    }
  }
  return Number((suspectCount / text.length).toFixed(4));
}

function hasHighBoilerplate(text: string): boolean {
  let matches = 0;
  for (const pattern of BOILERPLATE_PATTERNS) {
    if (pattern.test(text)) {
      matches += 1;
    }
  }
  return matches >= 3;
}

/**
 * Inspect normalized JD text for length, font-decoding issues, or webpage boilerplate.
 * PDF and URL sources always require human review before AI structuring.
 */
export function checkJdQuality(
  normalizedText: string,
  sourceType: JdSourceType,
): JdQualityReport {
  const warnings: string[] = [];
  const charCount = normalizedText.length;
  const wordCount = normalizedText ? normalizedText.split(/\s+/).length : 0;
  const garbledRatio = computeGarbledRatio(normalizedText);

  if (charCount < MIN_RECOMMENDED_CHARS) {
    warnings.push(
      `Text is very short (${charCount} characters); please verify extraction completeness.`,
    );
  }

  if (garbledRatio > MAX_GARBLED_RATIO) {
    warnings.push(
      'Detected potentially garbled characters from font encoding; please review carefully.',
    );
  }

  if (hasHighBoilerplate(normalizedText)) {
    warnings.push(
      'Detected possible webpage navigation or cookie boilerplate; trim unrelated text before analysis.',
    );
  }

  const recommendedStatus =
    sourceType === 'PASTE' && warnings.length === 0 ? 'READY' : 'NEEDS_REVIEW';

  return {
    warnings,
    charCount,
    wordCount,
    garbledRatio,
    recommendedStatus,
  };
}
