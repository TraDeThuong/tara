import { createHash } from 'node:crypto';
import {
  CAREER_AI_SCHEMA_VERSION,
  LlmStructuredJdSchema,
  StructuredJdSchema,
  type StructuredJd,
  type StructuredRequirement,
  type StructuredResponsibility,
} from '@tara/contracts';
import type { JobDescription } from '../../../generated/prisma/client.js';
import {
  buildJdStructuringPrompt,
  CAREER_AI_PROMPT_VERSION,
  getLlmProvider,
  type LlmProvider,
  type LlmUsageTelemetry,
} from '../llm/index.js';
import { canonicalJsonStringify } from './profile-snapshot.port.js';

const LOW_SIGNAL_KEYWORDS = new Set([
  'experience',
  'background',
  'programming',
  'skill',
  'skills',
  'develop',
  'maintain',
  'knowledge',
  'ability',
]);

const MAX_KEYWORDS_PER_REQUIREMENT = 12;

export interface StructuredJdExtractionResult {
  structured: StructuredJd;
  usage: LlmUsageTelemetry;
}

function normalizeOptionalHeaderField(value: string | null): string | null {
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function formatRequirementId(index: number): string {
  const num = index + 1;
  return `REQ-${num < 10 ? `0${num}` : String(num)}`;
}

function formatResponsibilityId(index: number): string {
  const num = index + 1;
  return `RESP-${num < 10 ? `0${num}` : String(num)}`;
}

function normalizeKeywords(keywords: string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const keyword of keywords) {
    const trimmed = keyword.replace(/^#+/, '').trim();
    if (!trimmed) continue;
    const dedupeKey = trimmed.toLowerCase();
    if (LOW_SIGNAL_KEYWORDS.has(dedupeKey) || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    normalized.push(trimmed);
    if (normalized.length >= MAX_KEYWORDS_PER_REQUIREMENT) break;
  }

  return normalized;
}

/** Keep alternatives only when they name at least two of the requirement's own keywords. */
function normalizeAnyOfKeywords(anyOf: string[], keywords: string[]): string[] {
  const wanted = new Set(normalizeKeywords(anyOf).map((keyword) => keyword.toLowerCase()));
  const selected = keywords.filter((keyword) => wanted.has(keyword.toLowerCase()));
  return selected.length >= 2 ? selected : [];
}

/**
 * Normalize and enforce deterministic invariants on LLM-extracted JD outputs:
 * - Sequential collision-free `RESP-01..NN` and `REQ-01..NN` IDs
 * - `INFERRED` requirements are strictly capped at `PREFERRED` (never `MANDATORY`)
 * - Trimmed statements and deduplicated non-empty keywords (up to 12 per item)
 */
export function sanitizeStructuredJd(raw: StructuredJd): StructuredJd {
  const sanitizedResponsibilities: StructuredResponsibility[] = raw.responsibilities
    .map((resp) => ({
      respId: resp.respId,
      statement: resp.statement.trim(),
      keywords: normalizeKeywords(resp.keywords),
    }))
    .filter((resp) => resp.statement.length > 0)
    .map((resp, index) => ({
      ...resp,
      respId: formatResponsibilityId(index),
    }));

  const sanitizedRequirements: StructuredRequirement[] = raw.requirements
    .map((req) => ({ ...req, keywords: normalizeKeywords(req.keywords) }))
    .map((req) => ({
      reqId: req.reqId,
      category: req.category,
      // Guardrail: inferred requirements can never become mandatory blockers.
      importance: req.originType === 'INFERRED' ? 'PREFERRED' : req.importance,
      originType: req.originType,
      statement: req.statement.trim(),
      keywords: req.keywords,
      ...(req.anyOfKeywords
        ? { anyOfKeywords: normalizeAnyOfKeywords(req.anyOfKeywords, req.keywords) }
        : {}),
      ...(req.track !== undefined
        ? { track: normalizeOptionalHeaderField(req.track) }
        : {}),
      ...(req.isEntryCondition !== undefined ? { isEntryCondition: req.isEntryCondition } : {}),
    }))
    .filter((req) => req.statement.length > 0)
    .map((req, index) => ({
      ...req,
      reqId: formatRequirementId(index),
    }));

  return StructuredJdSchema.parse({
    schemaVersion: CAREER_AI_SCHEMA_VERSION,
    roleTitle: normalizeOptionalHeaderField(raw.roleTitle),
    seniorityLevel: normalizeOptionalHeaderField(raw.seniorityLevel),
    domain: normalizeOptionalHeaderField(raw.domain),
    hiringStatus: raw.hiringStatus,
    targetTimeline: normalizeOptionalHeaderField(raw.targetTimeline),
    region: normalizeOptionalHeaderField(raw.region),
    summary: raw.summary.trim(),
    responsibilities: sanitizedResponsibilities,
    requirements: sanitizedRequirements,
  });
}

/**
 * Extract structured requirements (`REQ-01..NN`) from normalized JD text using
 * the configured fast-tier LLM provider with untrusted-JD prompt delimiters.
 */
export async function structureJdText(
  normalizedText: string,
  options?: { provider?: LlmProvider },
): Promise<StructuredJdExtractionResult> {
  const prompt = buildJdStructuringPrompt(normalizedText);
  const provider = options?.provider ?? getLlmProvider();

  const result = await provider.generateStructured({
    task: 'JD_STRUCTURING',
    schemaName: 'StructuredJd',
    schema: LlmStructuredJdSchema,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    promptVersion: prompt.promptVersion,
    modelTier: 'fast',
    temperature: 0.1,
  });

  return {
    structured: sanitizeStructuredJd(result.data),
    usage: result.usage,
  };
}

/**
 * Return cached `StructuredJd` only when both schema version and active prompt
 * version match, ensuring prompt upgrades invalidate stale caches cleanly.
 */
export function isCachedStructuredJdValid(
  jd: Pick<
    JobDescription,
    'structuredRequirementsJson' | 'requirementsSchemaVersion' | 'structuringPromptVersion'
  >,
): StructuredJd | null {
  if (
    jd.requirementsSchemaVersion !== CAREER_AI_SCHEMA_VERSION ||
    jd.structuringPromptVersion !== CAREER_AI_PROMPT_VERSION ||
    jd.structuredRequirementsJson === null
  ) {
    return null;
  }

  const parsed = StructuredJdSchema.safeParse(jd.structuredRequirementsJson);
  return parsed.success ? parsed.data : null;
}

/**
 * Deterministic SHA-256 of a StructuredJd (canonical key order). Used to bind each
 * CompatibilityAnalysis to the exact requirement set (`REQ-01..NN`) it evaluated,
 * because re-structuring the same `contentHash` re-numbers requirement IDs.
 */
export function computeStructuredJdHash(structuredJd: StructuredJd): string {
  return createHash('sha256')
    .update(canonicalJsonStringify(structuredJd), 'utf8')
    .digest('hex');
}

/** Hash of the persisted structured JD JSON, or null when absent/invalid. */
export function hashPersistedStructuredJd(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  const parsed = StructuredJdSchema.safeParse(raw);
  return parsed.success ? computeStructuredJdHash(parsed.data) : null;
}
