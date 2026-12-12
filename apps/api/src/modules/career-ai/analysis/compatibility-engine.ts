import {
  CAREER_AI_SCHEMA_VERSION,
  CompatibilityReportSchema,
  LlmCompatibilityAssessmentSchema,
  ScoringCategoryValues,
  type AnalysisConfidence,
  type ApplicationVerdict,
  type CategoryScoreItem,
  type CompatibilityReport,
  type EvidenceItem,
  type EvidenceSourceType,
  type JdRequirementCategory,
  type JdRequirementImportance,
  type LlmCompatibilityAssessment,
  type LlmRequirementEvaluation,
  type RequirementMatchStatus,
  type RequirementResult,
  type RequirementStatusSource,
  type ScoringCategory,
  type SkillRoadmapItem,
  type StructuredJd,
  type StructuredRequirement,
  type TechnicalSkillsGapAnalysis,
} from '@tara/contracts';
import {
  buildCompatibilityAnalysisPrompt,
  getLlmProvider,
  type LlmProvider,
  type LlmUsageTelemetry,
} from '../llm/index.js';
import { computeStructuredJdHash } from './jd-structurer.js';
import {
  isValidSnapshotSourceId,
  type ProfileSnapshot,
} from './profile-snapshot.port.js';

/**
 * Bump whenever deterministic scoring/grounding semantics change so cached
 * analyses computed by an older engine are never reused (`DEC-055`).
 */
export const SCORING_ENGINE_VERSION = '2.1.0' as const;
const MIN_SCORED_REQUIREMENTS_FOR_FULL_CONFIDENCE = 3;
const TINY_JD_SCORE_CAP = 55;

export const BASE_CATEGORY_WEIGHTS: Readonly<Record<ScoringCategory, number>> = {
  TECHNICAL_SKILLS: 0.35,
  WORK_EXPERIENCE: 0.25,
  PROJECT_EXPERIENCE: 0.2,
  EDUCATION_CERTIFICATIONS: 0.1,
  LANGUAGE_OTHER: 0.1,
};

export const REQUIREMENT_TO_SCORING_CATEGORY: Readonly<
  Record<JdRequirementCategory, ScoringCategory>
> = {
  TECHNICAL_SKILL: 'TECHNICAL_SKILLS',
  WORK_EXPERIENCE: 'WORK_EXPERIENCE',
  SENIORITY: 'WORK_EXPERIENCE',
  RESPONSIBILITY: 'WORK_EXPERIENCE',
  PROJECT_EXPERIENCE: 'PROJECT_EXPERIENCE',
  EDUCATION: 'EDUCATION_CERTIFICATIONS',
  CERTIFICATION: 'EDUCATION_CERTIFICATIONS',
  LANGUAGE: 'LANGUAGE_OTHER',
  SOFT_SKILL: 'LANGUAGE_OTHER',
  ELIGIBILITY_LOCATION: 'LANGUAGE_OTHER',
  APPLICATION_PROCESS: 'LANGUAGE_OTHER',
  JOB_OVERVIEW: 'LANGUAGE_OTHER',
  OTHER: 'LANGUAGE_OTHER',
};

export const IMPORTANCE_MULTIPLIER: Readonly<Record<JdRequirementImportance, number>> = {
  MANDATORY: 1.0,
  PREFERRED: 0.4,
};

/**
 * NOT_EVIDENCED requirements stay in the denominator (credit 0) so that missing
 * proof can never score higher than honest partial/negative evaluations.
 * PREFERRED items are half-weighted because absence of proof is weaker than NOT_MET.
 * Resulting order for a PREFERRED item: PARTIALLY_MATCHED > NOT_EVIDENCED > NOT_MET.
 */
export const NOT_EVIDENCED_WEIGHT_FACTOR: Readonly<Record<JdRequirementImportance, number>> = {
  MANDATORY: 1.0,
  PREFERRED: 0.5,
};

const MATCH_CREDIT: Readonly<Record<RequirementMatchStatus, number>> = {
  MATCHED: 1.0,
  PARTIALLY_MATCHED: 0.5,
  NOT_EVIDENCED: 0,
  NOT_MET: 0,
  NOT_APPLICABLE: 0,
};

/** Administrative categories are never evaluative fit criteria. */
const RULE_NOT_APPLICABLE_CATEGORIES: ReadonlySet<JdRequirementCategory> = new Set([
  'APPLICATION_PROCESS',
  'JOB_OVERVIEW',
]);

/** Evaluated and surfaced as blockers/checks, but excluded from the weighted score. */
const UNSCORED_CATEGORIES: ReadonlySet<JdRequirementCategory> = new Set([
  'ELIGIBILITY_LOCATION',
]);

/** Categories where the model may legitimately answer NOT_APPLICABLE. */
const NOT_APPLICABLE_ALLOWED_CATEGORIES: ReadonlySet<JdRequirementCategory> = new Set([
  'APPLICATION_PROCESS',
  'JOB_OVERVIEW',
  'ELIGIBILITY_LOCATION',
  'SOFT_SKILL',
  'OTHER',
]);

const VERDICT_RANK: Readonly<Record<ApplicationVerdict, number>> = {
  NOT_RECOMMENDED_YET: 0,
  STRETCH: 1,
  YES_WITH_TAILORING: 2,
  STRONG_YES: 3,
};

const SNIPPET_MIN_TOKEN_OVERLAP = 0.5;

const SNIPPET_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'that', 'this', 'are', 'was', 'were',
  'has', 'have', 'had', 'its', 'our', 'their', 'using', 'used', 'use', 'via', 'of',
  'in', 'on', 'at', 'to', 'by', 'as', 'an', 'or', 'is', 'be', 'it',
]);

export interface LlmCompatibilityEvaluationResult {
  assessment: LlmCompatibilityAssessment;
  usage: LlmUsageTelemetry;
}

export interface DeterministicReportResult {
  report: CompatibilityReport;
  overallScore: number;
  confidenceLevel: AnalysisConfidence;
  categoryScores: CategoryScoreItem[];
  structuredJdHash: string;
}

interface CategoryAccumulator {
  numerator: number;
  denominator: number;
  matched: number;
  partial: number;
  notMet: number;
  notEvidenced: number;
}

interface EvidenceVerification {
  verifiedEvidenceMap: EvidenceItem[];
  validEvidenceIds: Set<string>;
  evidenceReqById: Map<string, string>;
  evidenceIdsByReqId: Map<string, string[]>;
  fabricatedSourceCount: number;
  unverifiedSnippetCount: number;
  malformedCount: number;
  rekeyedCount: number;
}

function clampScore(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

function cleanOptionalText(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function appendNote(existing: string | null, addition: string): string {
  return existing ? `${existing} ${addition}` : addition;
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 3)}...` : text;
}

function formatCategoryName(category: ScoringCategory): string {
  switch (category) {
    case 'TECHNICAL_SKILLS':
      return 'Technical Skills';
    case 'WORK_EXPERIENCE':
      return 'Work Experience';
    case 'PROJECT_EXPERIENCE':
      return 'Project Experience';
    case 'EDUCATION_CERTIFICATIONS':
      return 'Education & Certifications';
    case 'LANGUAGE_OTHER':
      return 'Language & Other';
  }
}

// ---------------------------------------------------------------------------
// Snippet grounding
// ---------------------------------------------------------------------------

function normalizeForMatch(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function tokenizeForGrounding(text: string): string[] {
  const matches = normalizeForMatch(text).match(/[\p{L}\p{N}][\p{L}\p{N}+#.\-]*/gu) ?? [];
  return matches
    .map((token) => token.replace(/[.\-]+$/u, ''))
    .filter((token) => token.length >= 2 && !SNIPPET_STOPWORDS.has(token));
}

/**
 * Build the raw, human-authored text for each snapshot entity. Snippets are verified
 * against this raw text (never against LLM-distilled digest facts) so hallucinated
 * digest content cannot be laundered into "verified" evidence.
 */
export function buildSnapshotSourceTextIndex(snapshot: ProfileSnapshot): Map<string, string> {
  const index = new Map<string, string>();
  const join = (parts: Array<string | null | undefined | string[]>): string =>
    parts
      .flatMap((part) => (Array.isArray(part) ? part : [part]))
      .filter((part): part is string => typeof part === 'string' && part.length > 0)
      .join(' \n ');

  if (snapshot.profile) {
    const p = snapshot.profile;
    index.set(p.id, join([p.fullName, p.nickname, p.headline, p.bioShort, p.bioLong, p.location]));
  }
  for (const s of snapshot.skills) {
    index.set(s.id, join([s.name, s.category, s.proficiency]));
  }
  for (const e of snapshot.experiences) {
    index.set(
      e.id,
      join([e.role, e.company, e.location, e.workMode, e.summary, e.achievements, e.techStack]),
    );
  }
  for (const pr of snapshot.projects) {
    index.set(
      pr.id,
      join([
        pr.title,
        pr.role,
        pr.organization,
        pr.context,
        pr.summary,
        pr.description,
        pr.contributions,
        pr.techStack,
      ]),
    );
  }
  for (const ed of snapshot.education) {
    index.set(ed.id, join([ed.institution, ed.degree, ed.fieldOfStudy, ed.highlights]));
  }
  for (const c of snapshot.certifications) {
    index.set(c.id, join([c.name, c.issuer, c.credentialId]));
  }
  return index;
}

/**
 * A snippet is grounded when it is a verbatim substring of the source entity text,
 * or when at least half of its significant tokens appear in that text.
 */
export function isSnippetGrounded(snippet: string, sourceText: string | undefined): boolean {
  if (!sourceText) return false;
  const normalizedSnippet = normalizeForMatch(snippet);
  const normalizedSource = normalizeForMatch(sourceText);
  if (normalizedSnippet.length > 0 && normalizedSource.includes(normalizedSnippet)) {
    return true;
  }

  const snippetTokens = Array.from(new Set(tokenizeForGrounding(snippet)));
  if (snippetTokens.length === 0) return false;
  const sourceTokens = new Set(tokenizeForGrounding(sourceText));
  const hits = snippetTokens.filter((token) => sourceTokens.has(token)).length;
  return hits / snippetTokens.length >= SNIPPET_MIN_TOKEN_OVERLAP;
}

// ---------------------------------------------------------------------------
// Evidence verification
// ---------------------------------------------------------------------------

function verifyEvidenceItems(
  assessment: LlmCompatibilityAssessment,
  requirementById: Map<string, StructuredRequirement>,
  validSourceIds: Map<string, EvidenceSourceType>,
  sourceTextIndex: Map<string, string>,
): EvidenceVerification {
  const verifiedEvidenceMap: EvidenceItem[] = [];
  const validEvidenceIds = new Set<string>();
  const evidenceReqById = new Map<string, string>();
  const evidenceIdsByReqId = new Map<string, string[]>();
  const seenSignatures = new Set<string>();
  let fabricatedSourceCount = 0;
  let unverifiedSnippetCount = 0;
  let malformedCount = 0;
  let rekeyedCount = 0;

  for (const item of assessment.evidenceMap) {
    const rawEvidenceId = item.evidenceId.trim();
    const reqId = item.requirementId.trim();
    const sourceId = item.sourceId.trim();
    const snippet = item.quotedSnippet.trim();
    const explanation = item.connectionExplanation.trim();

    if (!rawEvidenceId || !snippet || !explanation || !requirementById.has(reqId)) {
      malformedCount += 1;
      continue;
    }
    if (!isValidSnapshotSourceId(validSourceIds, sourceId, item.sourceType)) {
      fabricatedSourceCount += 1;
      continue;
    }
    if (!isSnippetGrounded(snippet, sourceTextIndex.get(sourceId))) {
      unverifiedSnippetCount += 1;
      continue;
    }

    const signature = `${reqId}|${sourceId}|${normalizeForMatch(snippet)}`;
    if (seenSignatures.has(signature)) {
      continue; // exact duplicate, silently collapsed
    }
    seenSignatures.add(signature);

    // Collision-safe re-keying: the model sometimes reuses "EV-01" for distinct items.
    let evidenceId = rawEvidenceId;
    if (validEvidenceIds.has(evidenceId)) {
      let suffix = 2;
      while (validEvidenceIds.has(`${rawEvidenceId}.${suffix}`)) suffix += 1;
      evidenceId = `${rawEvidenceId}.${suffix}`;
      rekeyedCount += 1;
    }

    verifiedEvidenceMap.push({
      evidenceId,
      requirementId: reqId,
      sourceType: item.sourceType,
      sourceId,
      quotedSnippet: snippet,
      connectionExplanation: explanation,
    });
    validEvidenceIds.add(evidenceId);
    evidenceReqById.set(evidenceId, reqId);

    const list = evidenceIdsByReqId.get(reqId);
    if (list) list.push(evidenceId);
    else evidenceIdsByReqId.set(reqId, [evidenceId]);
  }

  return {
    verifiedEvidenceMap,
    validEvidenceIds,
    evidenceReqById,
    evidenceIdsByReqId,
    fabricatedSourceCount,
    unverifiedSnippetCount,
    malformedCount,
    rekeyedCount,
  };
}

// ---------------------------------------------------------------------------
// Requirement normalization (status + weight)
// ---------------------------------------------------------------------------

function computeScoringWeight(
  category: JdRequirementCategory,
  importance: JdRequirementImportance,
  matchStatus: RequirementMatchStatus,
): { scoringWeight: number; excludedFromScore: boolean } {
  if (matchStatus === 'NOT_APPLICABLE' || UNSCORED_CATEGORIES.has(category)) {
    return { scoringWeight: 0, excludedFromScore: true };
  }
  const base = IMPORTANCE_MULTIPLIER[importance];
  const weight =
    matchStatus === 'NOT_EVIDENCED' ? base * NOT_EVIDENCED_WEIGHT_FACTOR[importance] : base;
  return { scoringWeight: Number(weight.toFixed(4)), excludedFromScore: false };
}

function normalizeEvaluations(
  requirements: StructuredRequirement[],
  llmEvaluations: LlmRequirementEvaluation[],
  evidence: EvidenceVerification,
): {
  results: RequirementResult[];
  synthesizedCount: number;
  downgradedCount: number;
  overrideCount: number;
  crossReferenceCount: number;
} {
  const llmEvalByReqId = new Map<string, LlmRequirementEvaluation>();
  for (const evaluation of llmEvaluations) {
    const key = evaluation.reqId.trim();
    if (!llmEvalByReqId.has(key)) llmEvalByReqId.set(key, evaluation);
  }

  const results: RequirementResult[] = [];
  let synthesizedCount = 0;
  let downgradedCount = 0;
  let overrideCount = 0;
  let crossReferenceCount = 0;

  for (const req of requirements) {
    const scoringCategory = REQUIREMENT_TO_SCORING_CATEGORY[req.category];
    const importance: JdRequirementImportance =
      req.originType === 'INFERRED' ? 'PREFERRED' : req.importance;
    const rawEval = llmEvalByReqId.get(req.reqId);

    // Evidence is strictly bound to the requirement it was emitted for. Evidence IDs
    // the model cites from another requirement are ignored (counted for transparency).
    const evidenceIds = [...(evidence.evidenceIdsByReqId.get(req.reqId) ?? [])];
    if (rawEval) {
      for (const id of rawEval.evidenceIds) {
        const owner = evidence.evidenceReqById.get(id.trim());
        if (owner && owner !== req.reqId) crossReferenceCount += 1;
      }
    }

    let matchStatus: RequirementMatchStatus;
    let statusSource: RequirementStatusSource = 'MODEL';
    let partialReason = cleanOptionalText(rawEval?.partialReason);
    let missingAspect = cleanOptionalText(rawEval?.missingAspect);
    let gapNote = cleanOptionalText(rawEval?.gapNote);

    if (RULE_NOT_APPLICABLE_CATEGORIES.has(req.category)) {
      matchStatus = 'NOT_APPLICABLE';
      statusSource = rawEval?.matchStatus === 'NOT_APPLICABLE' ? 'MODEL' : 'RULE_NOT_APPLICABLE';
      partialReason = null;
      missingAspect = null;
    } else if (!rawEval) {
      synthesizedCount += 1;
      matchStatus = 'NOT_EVIDENCED';
      statusSource = 'SYNTHESIZED';
      gapNote = 'Requirement was not evaluated by the model and was marked NOT_EVIDENCED.';
    } else {
      matchStatus = rawEval.matchStatus;

      if (
        matchStatus === 'NOT_APPLICABLE' &&
        !NOT_APPLICABLE_ALLOWED_CATEGORIES.has(req.category)
      ) {
        overrideCount += 1;
        matchStatus = 'NOT_EVIDENCED';
        statusSource = 'RULE_OVERRIDE';
        gapNote = appendNote(
          gapNote,
          'The model marked this evaluative requirement NOT_APPLICABLE; it was reset to NOT_EVIDENCED so it still counts toward the score.',
        );
      }

      if (
        (matchStatus === 'MATCHED' || matchStatus === 'PARTIALLY_MATCHED') &&
        evidenceIds.length === 0
      ) {
        downgradedCount += 1;
        matchStatus = 'NOT_EVIDENCED';
        statusSource = 'DOWNGRADED';
        partialReason = null;
        missingAspect = null;
        gapNote = appendNote(
          gapNote,
          'Downgraded to NOT_EVIDENCED because no verified snapshot evidence was bound to this requirement.',
        );
      }
    }

    if (matchStatus !== 'PARTIALLY_MATCHED') {
      partialReason = matchStatus === 'MATCHED' ? null : partialReason;
      missingAspect = matchStatus === 'MATCHED' ? null : missingAspect;
    }

    const { scoringWeight, excludedFromScore } = computeScoringWeight(
      req.category,
      importance,
      matchStatus,
    );

    results.push({
      reqId: req.reqId,
      statement: req.statement,
      category: req.category,
      scoringCategory,
      importance,
      originType: req.originType,
      keywords: [...req.keywords],
      matchStatus,
      statusSource,
      scoringWeight,
      excludedFromScore,
      evidenceIds: matchStatus === 'NOT_APPLICABLE' ? [] : evidenceIds,
      partialReason,
      missingAspect,
      gapNote,
    });
  }

  return { results, synthesizedCount, downgradedCount, overrideCount, crossReferenceCount };
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

function computeCategoryScoresAndOverall(
  results: RequirementResult[],
  assessment: LlmCompatibilityAssessment,
): {
  categoryScores: CategoryScoreItem[];
  overallScore: number;
  activeWeightSum: number;
  scoredCount: number;
  uncappedScore: number | null;
  scoreCapReason: string | null;
} {
  const accumulators = new Map<ScoringCategory, CategoryAccumulator>();
  for (const category of ScoringCategoryValues) {
    accumulators.set(category, {
      numerator: 0,
      denominator: 0,
      matched: 0,
      partial: 0,
      notMet: 0,
      notEvidenced: 0,
    });
  }

  for (const item of results) {
    if (item.excludedFromScore) continue;
    const acc = accumulators.get(item.scoringCategory)!;
    acc.numerator += MATCH_CREDIT[item.matchStatus] * item.scoringWeight;
    acc.denominator += item.scoringWeight;
    if (item.matchStatus === 'MATCHED') acc.matched += 1;
    else if (item.matchStatus === 'PARTIALLY_MATCHED') acc.partial += 1;
    else if (item.matchStatus === 'NOT_MET') acc.notMet += 1;
    else if (item.matchStatus === 'NOT_EVIDENCED') acc.notEvidenced += 1;
  }

  const rationaleByCategory = new Map<ScoringCategory, string>();
  for (const entry of assessment.categoryRationales) {
    if (!rationaleByCategory.has(entry.category)) {
      const cleaned = cleanOptionalText(entry.rationale);
      if (cleaned) rationaleByCategory.set(entry.category, cleaned);
    }
  }

  let activeWeightSum = 0;
  for (const category of ScoringCategoryValues) {
    if (accumulators.get(category)!.denominator > 0) {
      activeWeightSum += BASE_CATEGORY_WEIGHTS[category];
    }
  }

  // Overall score is computed from unrounded category ratios to avoid double rounding.
  let weightedRatioSum = 0;
  const categoryScores: CategoryScoreItem[] = ScoringCategoryValues.map((category) => {
    const acc = accumulators.get(category)!;
    if (acc.denominator <= 0 || activeWeightSum <= 0) {
      return {
        category,
        weightEffective: 0,
        score: 0,
        status: 'NOT_APPLICABLE' as const,
        rationale: `No scored requirements in ${formatCategoryName(category)} for this JD; its weight was redistributed to active categories.`,
      };
    }

    const ratio = acc.numerator / acc.denominator;
    const baseWeight = BASE_CATEGORY_WEIGHTS[category];
    weightedRatioSum += ratio * baseWeight;

    const tally = `Deterministic tally: ${acc.matched} matched · ${acc.partial} partial · ${acc.notMet} not met · ${acc.notEvidenced} not evidenced.`;
    const llmRationale = rationaleByCategory.get(category);

    return {
      category,
      weightEffective: Number((baseWeight / activeWeightSum).toFixed(4)),
      score: clampScore(ratio * 100),
      status: 'ACTIVE' as const,
      rationale: llmRationale ? `${llmRationale} (${tally})` : tally,
    };
  });

  const rawOverallScore =
    activeWeightSum > 0 ? clampScore((weightedRatioSum / activeWeightSum) * 100) : 0;
  const scoredCount = results.filter((r) => !r.excludedFromScore).length;
  let overallScore = rawOverallScore;
  let uncappedScore: number | null = null;
  let scoreCapReason: string | null = null;

  if (
    scoredCount > 0 &&
    scoredCount < MIN_SCORED_REQUIREMENTS_FOR_FULL_CONFIDENCE &&
    rawOverallScore > TINY_JD_SCORE_CAP
  ) {
    overallScore = TINY_JD_SCORE_CAP;
    uncappedScore = rawOverallScore;
    scoreCapReason = `Score capped at ${TINY_JD_SCORE_CAP}/100 (from ${rawOverallScore}/100) because the JD only produced ${scoredCount} scored requirement(s) (< ${MIN_SCORED_REQUIREMENTS_FOR_FULL_CONFIDENCE}).`;
  }

  return {
    categoryScores,
    overallScore,
    activeWeightSum,
    scoredCount,
    uncappedScore,
    scoreCapReason,
  };
}

// ---------------------------------------------------------------------------
// Deterministic narrative reconciliation
// ---------------------------------------------------------------------------

function verdictCapForScore(score: number): ApplicationVerdict {
  if (score >= 80) return 'STRONG_YES';
  if (score >= 65) return 'YES_WITH_TAILORING';
  if (score >= 45) return 'STRETCH';
  return 'NOT_RECOMMENDED_YET';
}

function minVerdict(a: ApplicationVerdict, b: ApplicationVerdict): ApplicationVerdict {
  return VERDICT_RANK[a] <= VERDICT_RANK[b] ? a : b;
}

/**
 * The model verdict may only be lowered (never raised) by deterministic caps:
 * score band, mandatory NOT_MET gaps / eligibility blockers, and LOW confidence.
 */
export function reconcileVerdict(input: {
  modelVerdict: ApplicationVerdict;
  overallScore: number;
  mandatoryNotMetCount: number;
  confidenceLevel: AnalysisConfidence;
}): { verdict: ApplicationVerdict; reason: string | null } {
  let cap = verdictCapForScore(input.overallScore);
  const reasons: string[] = [`score ${input.overallScore}/100 caps at ${cap}`];

  if (input.mandatoryNotMetCount > 0) {
    cap = minVerdict(cap, 'STRETCH');
    reasons.push(`${input.mandatoryNotMetCount} mandatory requirement(s) NOT_MET caps at STRETCH`);
  }
  if (input.confidenceLevel === 'LOW') {
    cap = minVerdict(cap, 'YES_WITH_TAILORING');
    reasons.push('LOW confidence caps at YES_WITH_TAILORING');
  }

  const verdict = minVerdict(input.modelVerdict, cap);
  if (verdict === input.modelVerdict) {
    return { verdict, reason: null };
  }
  return {
    verdict,
    reason: `Model verdict ${input.modelVerdict} lowered to ${verdict}: ${reasons.join('; ')}.`,
  };
}

function collectSnapshotSkillVocabulary(snapshot: ProfileSnapshot): string[] {
  const vocab = new Set<string>();
  for (const s of snapshot.skills) vocab.add(normalizeForMatch(s.name));
  for (const e of snapshot.experiences) e.techStack.forEach((t) => vocab.add(normalizeForMatch(t)));
  for (const p of snapshot.projects) p.techStack.forEach((t) => vocab.add(normalizeForMatch(t)));
  return [...vocab].filter((v) => v.length > 0);
}

/**
 * Section 8 lists are derived from deterministic TECHNICAL_SKILL results (never from
 * free-form LLM lists, which can contradict downgrades). `overqualified` keeps only
 * model-listed names that actually exist in the snapshot skills / tech stacks.
 */
export function deriveTechnicalSkillsGap(
  results: RequirementResult[],
  modelGap: TechnicalSkillsGapAnalysis,
  snapshot: ProfileSnapshot,
): TechnicalSkillsGapAnalysis {
  const buckets = { matched: [] as string[], partial: [] as string[], missing: [] as string[] };
  const seen = new Set<string>();

  const labelsFor = (item: RequirementResult): string[] =>
    item.keywords.length > 0 ? item.keywords : [truncate(item.statement, 80)];

  const push = (bucket: keyof typeof buckets, items: RequirementResult[]) => {
    for (const item of items) {
      for (const label of labelsFor(item)) {
        const key = normalizeForMatch(label);
        if (seen.has(key)) continue;
        seen.add(key);
        buckets[bucket].push(label);
      }
    }
  };

  const technical = results.filter(
    (item) => item.category === 'TECHNICAL_SKILL' && !item.excludedFromScore,
  );
  // Order matters: a label already matched is not repeated as partial/missing.
  push('matched', technical.filter((i) => i.matchStatus === 'MATCHED'));
  push('partial', technical.filter((i) => i.matchStatus === 'PARTIALLY_MATCHED'));
  push(
    'missing',
    technical.filter((i) => i.matchStatus === 'NOT_MET' || i.matchStatus === 'NOT_EVIDENCED'),
  );

  const vocab = collectSnapshotSkillVocabulary(snapshot);
  const overqualified = Array.from(
    new Set(
      modelGap.overqualified
        .map((name) => name.trim())
        .filter((name) => {
          const key = normalizeForMatch(name);
          return key.length > 0 && !seen.has(key) && vocab.some((v) => v === key || v.includes(key));
        }),
    ),
  );

  return { ...buckets, overqualified };
}

const EVIDENCE_REF_PATTERN = /EV-\d+(?:\.\d+)?/g;

function filterGroundedStrengths(strengths: string[], validEvidenceIds: Set<string>): string[] {
  return strengths
    .map((s) => s.trim())
    .filter((s) => {
      if (!s) return false;
      const refs = s.match(EVIDENCE_REF_PATTERN);
      if (!refs || refs.length === 0) return true;
      return refs.some((ref) => validEvidenceIds.has(ref));
    });
}

function sanitizeRoadmap(
  roadmap: SkillRoadmapItem[],
  resultByReqId: Map<string, RequirementResult>,
): SkillRoadmapItem[] {
  return [...roadmap]
    .sort((a, b) => a.learningOrder - b.learningOrder)
    .flatMap((item) => {
      const hadRefs = item.relatedReqIds.length > 0;
      const relatedReqIds = Array.from(
        new Set(item.relatedReqIds.map((id) => id.trim()).filter((id) => resultByReqId.has(id))),
      );
      // Drop steps whose every referenced requirement is already fully MATCHED.
      if (
        hadRefs &&
        relatedReqIds.length > 0 &&
        relatedReqIds.every((id) => resultByReqId.get(id)!.matchStatus === 'MATCHED')
      ) {
        return [];
      }
      return [{ ...item, relatedReqIds }];
    })
    .map((item, index) => ({ ...item, learningOrder: index + 1 }));
}

function countDraftItems(snapshot: ProfileSnapshot): number {
  return [
    ...snapshot.skills,
    ...snapshot.experiences,
    ...snapshot.projects,
    ...snapshot.education,
    ...snapshot.certifications,
  ].filter((item) => item.status === 'DRAFT').length;
}

// ---------------------------------------------------------------------------
// Warnings & confidence
// ---------------------------------------------------------------------------

function buildInsufficientDataWarnings(params: {
  snapshot: ProfileSnapshot;
  results: RequirementResult[];
  activeWeightSum: number;
  evidence: EvidenceVerification;
  downgradedCount: number;
  synthesizedCount: number;
  overrideCount: number;
  crossReferenceCount: number;
  draftItems: number;
}): { confidenceLevel: AnalysisConfidence; warnings: string[] } {
  const { snapshot, results, activeWeightSum, evidence } = params;
  const warnings: string[] = [];
  const rejectedEvidence =
    evidence.fabricatedSourceCount + evidence.unverifiedSnippetCount + evidence.malformedCount;

  if (!snapshot.profile) {
    warnings.push(
      'Base Profile record is missing from your portfolio snapshot; bio, headline, and location criteria could not be verified.',
    );
  }
  if (snapshot.skills.length === 0) {
    warnings.push(
      'Portfolio snapshot contains 0 Skills; add your verified technical skills to improve matching accuracy.',
    );
  }
  if (snapshot.experiences.length === 0 && snapshot.projects.length === 0) {
    warnings.push(
      'Portfolio snapshot contains neither Work Experience nor Projects, leaving practical delivery claims unverified.',
    );
  } else if (snapshot.projects.length === 0) {
    warnings.push(
      'Portfolio snapshot contains 0 Projects; adding project case studies provides concrete proof for hands-on requirements.',
    );
  }
  if (params.draftItems > 0) {
    warnings.push(
      `${params.draftItems} DRAFT portfolio item(s) were included as evidence; publish or remove them if they are not final.`,
    );
  }
  if (activeWeightSum <= 0) {
    warnings.push('No JD requirement produced an active scoring denominator.');
  }
  if (evidence.fabricatedSourceCount > 0) {
    warnings.push(
      `${evidence.fabricatedSourceCount} evidence reference(s) cited a sourceId/sourceType absent from your snapshot and were stripped.`,
    );
  }
  if (evidence.unverifiedSnippetCount > 0) {
    warnings.push(
      `${evidence.unverifiedSnippetCount} evidence quote(s) could not be found in the cited portfolio entity text and were stripped.`,
    );
  }
  if (evidence.malformedCount > 0) {
    warnings.push(
      `${evidence.malformedCount} malformed evidence item(s) (empty fields or unknown reqId) were stripped.`,
    );
  }
  if (params.crossReferenceCount > 0) {
    warnings.push(
      `${params.crossReferenceCount} evidence citation(s) pointed to evidence emitted for a different requirement and were ignored.`,
    );
  }
  if (params.downgradedCount > 0) {
    warnings.push(
      `${params.downgradedCount} positive evaluation(s) lacked verified evidence and were downgraded to NOT_EVIDENCED.`,
    );
  }
  if (params.overrideCount > 0) {
    warnings.push(
      `${params.overrideCount} evaluative requirement(s) marked NOT_APPLICABLE by the model were reset to NOT_EVIDENCED.`,
    );
  }
  if (params.synthesizedCount > 0) {
    warnings.push(
      `${params.synthesizedCount} JD requirement(s) were omitted by the model and defaulted to NOT_EVIDENCED.`,
    );
  }

  const eligibility = results.filter((r) => r.category === 'ELIGIBILITY_LOCATION');
  const eligibilityBlockers = eligibility.filter(
    (r) => r.matchStatus === 'NOT_MET' && r.importance === 'MANDATORY',
  );
  const eligibilityUnknown = eligibility.filter((r) => r.matchStatus === 'NOT_EVIDENCED');
  if (eligibilityBlockers.length > 0) {
    warnings.push(
      `Eligibility blocker(s) detected (not scored, but they cap the verdict): ${eligibilityBlockers.map((r) => `${r.reqId} ${truncate(r.statement, 80)}`).join('; ')}.`,
    );
  }
  if (eligibilityUnknown.length > 0) {
    warnings.push(
      `Verify eligibility/location manually (not scored): ${eligibilityUnknown.map((r) => r.reqId).join(', ')}.`,
    );
  }

  const notEvidenced = results.filter(
    (r) => r.matchStatus === 'NOT_EVIDENCED' && !r.excludedFromScore,
  );
  if (notEvidenced.length > 0) {
    const listed = notEvidenced
      .slice(0, 6)
      .map((r) => `${r.reqId} (${r.importance}): ${truncate(r.statement, 90)}`)
      .join('; ');
    const overflow = notEvidenced.length > 6 ? ` (+${notEvidenced.length - 6} more)` : '';
    warnings.push(
      `Portfolio lacks explicit evidence for ${notEvidenced.length} scored requirement(s) — add proof if applicable rather than assuming a gap: ${listed}${overflow}.`,
    );
  }

  const scored = results.filter((r) => !r.excludedFromScore);
  const notEvidencedRatio = scored.length > 0 ? notEvidenced.length / scored.length : 1;

  if (scored.length > 0 && scored.length < MIN_SCORED_REQUIREMENTS_FOR_FULL_CONFIDENCE) {
    warnings.push(
      `JD contains only ${scored.length} scored requirement(s) (< ${MIN_SCORED_REQUIREMENTS_FOR_FULL_CONFIDENCE}); confidence lowered to LOW and score capped at ${TINY_JD_SCORE_CAP}/100 due to insufficient JD signal.`,
    );
  }

  let confidenceLevel: AnalysisConfidence = 'HIGH';
  if (
    scored.length === 0 ||
    scored.length < MIN_SCORED_REQUIREMENTS_FOR_FULL_CONFIDENCE ||
    activeWeightSum <= 0 ||
    !snapshot.profile ||
    (snapshot.experiences.length === 0 && snapshot.projects.length === 0) ||
    notEvidencedRatio > 0.35 ||
    rejectedEvidence >= 3
  ) {
    confidenceLevel = 'LOW';
  } else if (
    notEvidencedRatio > 0.15 ||
    snapshot.projects.length === 0 ||
    rejectedEvidence > 0 ||
    params.downgradedCount > 0 ||
    params.overrideCount > 0
  ) {
    confidenceLevel = 'MEDIUM';
  }

  return { confidenceLevel, warnings };
}

function buildScoreExplanation(
  overallScore: number,
  categoryScores: CategoryScoreItem[],
  results: RequirementResult[],
  uncappedScore: number | null,
): string {
  const scored = results.filter((r) => !r.excludedFromScore);
  const count = (status: RequirementMatchStatus) =>
    scored.filter((r) => r.matchStatus === status).length;
  const excluded = results.length - scored.length;

  const activeSummary = categoryScores
    .filter((cat) => cat.status === 'ACTIVE')
    .map(
      (cat) =>
        `${formatCategoryName(cat.category)} ${cat.score}/100 (${Math.round(cat.weightEffective * 100)}%)`,
    )
    .join(', ');

  return `Deterministic weighted score is ${overallScore}/100${uncappedScore !== null ? ` (capped from ${uncappedScore}/100 due to < ${MIN_SCORED_REQUIREMENTS_FOR_FULL_CONFIDENCE} scored requirements)` : ''} across ${scored.length} scored requirements (${count('MATCHED')} matched, ${count('PARTIALLY_MATCHED')} partial, ${count('NOT_EVIDENCED')} not evidenced, ${count('NOT_MET')} not met); ${excluded} requirement(s) excluded from scoring (administrative / eligibility / n/a).${activeSummary ? ` Active weights: ${activeSummary}.` : ''}`;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Deterministically verify evidence grounding, compute weighted category & overall scores,
 * reconcile LLM narratives with deterministic results, and validate the full report.
 */
export function buildDeterministicCompatibilityReport(input: {
  structuredJd: StructuredJd;
  assessment: LlmCompatibilityAssessment;
  snapshot: ProfileSnapshot;
  validSourceIds: Map<string, EvidenceSourceType>;
  usedAiDigest?: boolean;
}): DeterministicReportResult {
  const requirementById = new Map(
    input.structuredJd.requirements.map((req) => [req.reqId, req]),
  );
  const structuredJdHash = computeStructuredJdHash(input.structuredJd);

  const evidence = verifyEvidenceItems(
    input.assessment,
    requirementById,
    input.validSourceIds,
    buildSnapshotSourceTextIndex(input.snapshot),
  );

  const { results, synthesizedCount, downgradedCount, overrideCount, crossReferenceCount } =
    normalizeEvaluations(
      input.structuredJd.requirements,
      input.assessment.requirementEvaluations,
      evidence,
    );
  const resultByReqId = new Map(results.map((r) => [r.reqId, r]));

  const {
    categoryScores,
    overallScore,
    activeWeightSum,
    uncappedScore,
    scoreCapReason,
  } = computeCategoryScoresAndOverall(results, input.assessment);

  const draftItems = countDraftItems(input.snapshot);
  const insufficientDataWarnings = buildInsufficientDataWarnings({
    snapshot: input.snapshot,
    results,
    activeWeightSum,
    evidence,
    downgradedCount,
    synthesizedCount,
    overrideCount,
    crossReferenceCount,
    draftItems,
  });

  const mandatoryNotMetCount = results.filter(
    (r) => r.matchStatus === 'NOT_MET' && r.importance === 'MANDATORY',
  ).length;
  const modelVerdict = input.assessment.applicationRecommendations.shouldApply;
  const verdict = reconcileVerdict({
    modelVerdict,
    overallScore,
    mandatoryNotMetCount,
    confidenceLevel: insufficientDataWarnings.confidenceLevel,
  });
  if (verdict.reason) {
    insufficientDataWarnings.warnings.push(verdict.reason);
  }

  const report = CompatibilityReportSchema.parse({
    schemaVersion: CAREER_AI_SCHEMA_VERSION,
    executiveSummary: input.assessment.executiveSummary,
    overallScore: {
      score: overallScore,
      explanation: buildScoreExplanation(overallScore, categoryScores, results, uncappedScore),
    },
    categoryScores,
    matchedRequirements: results
      .filter((r) => r.matchStatus === 'MATCHED')
      .map((r) => ({ reqId: r.reqId, statement: r.statement, evidenceIds: r.evidenceIds })),
    partialMatches: results
      .filter((r) => r.matchStatus === 'PARTIALLY_MATCHED')
      .map((r) => ({
        reqId: r.reqId,
        statement: r.statement,
        partialReason: r.partialReason,
        missingAspect: r.missingAspect,
      })),
    missingRequirements: results
      .filter(
        (r): r is RequirementResult & { matchStatus: 'NOT_EVIDENCED' | 'NOT_MET' } =>
          r.matchStatus === 'NOT_EVIDENCED' || r.matchStatus === 'NOT_MET',
      )
      .map((r) => ({
        reqId: r.reqId,
        statement: r.statement,
        matchStatus: r.matchStatus,
        importance: r.importance,
        gapNote: r.gapNote,
      })),
    experienceGapAnalysis: input.assessment.experienceGapAnalysis,
    technicalSkillsGapAnalysis: deriveTechnicalSkillsGap(
      results,
      input.assessment.technicalSkillsGapAnalysis,
      input.snapshot,
    ),
    projectRelevanceAnalysis: input.assessment.projectRelevanceAnalysis,
    educationCertificationMatch: input.assessment.educationCertificationMatch,
    languageSoftSkillsAssessment: input.assessment.languageSoftSkillsAssessment,
    strengths: filterGroundedStrengths(input.assessment.strengths, evidence.validEvidenceIds),
    weaknesses: input.assessment.weaknesses,
    improvementRecommendations: input.assessment.improvementRecommendations,
    skillDevelopmentRoadmap: sanitizeRoadmap(
      input.assessment.skillDevelopmentRoadmap,
      resultByReqId,
    ),
    applicationRecommendations: {
      ...input.assessment.applicationRecommendations,
      shouldApply: verdict.verdict,
    },
    evidenceMap: evidence.verifiedEvidenceMap,
    insufficientDataWarnings,
    requirementResults: results,
    scoringMeta: {
      scoringEngineVersion: SCORING_ENGINE_VERSION,
      structuredJdHash,
      modelVerdict: verdict.reason ? modelVerdict : null,
      verdictAdjustmentReason: verdict.reason,
      draftItemsIncluded: draftItems,
      usedAiDigest: Boolean(input.usedAiDigest),
      uncappedScore,
      scoreCapReason,
    },
  });

  return {
    report,
    overallScore,
    confidenceLevel: insufficientDataWarnings.confidenceLevel,
    categoryScores,
    structuredJdHash,
  };
}

/**
 * Execute the single primary-tier LLM compatibility evaluation pass outside any DB transaction.
 */
export async function evaluateCompatibilityWithLlm(input: {
  structuredJd: StructuredJd;
  normalizedJdText: string;
  profileContext: string;
  provider?: LlmProvider;
}): Promise<LlmCompatibilityEvaluationResult> {
  const prompt = buildCompatibilityAnalysisPrompt({
    structuredJdJson: JSON.stringify(input.structuredJd),
    normalizedJdText: input.normalizedJdText,
    profileContext: input.profileContext,
  });
  const provider = input.provider ?? getLlmProvider();

  const result = await provider.generateStructured({
    schemaName: 'LlmCompatibilityAssessment',
    schema: LlmCompatibilityAssessmentSchema,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    promptVersion: prompt.promptVersion,
    modelTier: 'primary',
    temperature: 0.15,
    maxOutputTokens: 8192,
  });

  return {
    assessment: result.data,
    usage: result.usage,
  };
}
