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
import { extractKnownTech } from '../../../shared/tech/tech-terms.js';
import {
  applyEvidenceRules,
  buildProfileEvidenceIndex,
  evaluateMaximumYearsGate,
  isEntryConditionRequirement,
  requirementKeywordSupport,
  resolveAnyOfKeywords,
  type ProfileEvidenceIndex,
} from './evidence-rules.js';
import { computeStructuredJdHash } from './jd-structurer.js';
import { formatPeriod } from './profile-prompt-formatter.js';
import {
  isValidSnapshotSourceId,
  type ProfileSnapshot,
} from './profile-snapshot.port.js';

/**
 * Bump whenever deterministic scoring/grounding semantics change so cached
 * analyses computed by an older engine are never reused (`DEC-055`).
 */
export const SCORING_ENGINE_VERSION = '3.2.0' as const;
const MIN_SCORED_REQUIREMENTS_FOR_FULL_CONFIDENCE = 3;
const TINY_JD_SCORE_CAP = 55;

/**
 * A category only earns its full base weight once it carries this much requirement
 * weight, so a single easy item can no longer decide 25% of the score on its own.
 */
const CATEGORY_FULL_WEIGHT_MASS = 2;

/** Highest score each confidence level may show; 90+ is reserved for HIGH confidence. */
const CONFIDENCE_SCORE_CAP: Readonly<Record<AnalysisConfidence, number>> = {
  HIGH: 100,
  MEDIUM: 89,
  LOW: 79,
};

/** Mandatory requirements in these categories are hard criteria: missing one limits the score. */
const HARD_CATEGORIES: ReadonlySet<JdRequirementCategory> = new Set([
  'TECHNICAL_SKILL',
  'WORK_EXPERIENCE',
  'SENIORITY',
  'PROJECT_EXPERIENCE',
  'EDUCATION',
  'CERTIFICATION',
  'LANGUAGE',
]);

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

/** Status sources that do not mean the server disagreed with the model. */
const UNADJUSTED_SOURCES: ReadonlySet<RequirementStatusSource> = new Set([
  'MODEL',
  'RULE_NOT_APPLICABLE',
  'RULE_COMPUTED',
]);

/** Administrative categories are never evaluative fit criteria. */
const RULE_NOT_APPLICABLE_CATEGORIES: ReadonlySet<JdRequirementCategory> = new Set([
  'APPLICATION_PROCESS',
  'JOB_OVERVIEW',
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

const SNIPPET_MIN_TOKEN_OVERLAP = 0.75;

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
  /** Status-independent requirement weight, used only to size the category. */
  mass: number;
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
    index.set(
      p.id,
      join([
        p.fullName,
        p.nickname,
        p.headline,
        p.bioShort,
        p.bioLong,
        p.location,
        p.openToWork ? 'Open to work' : null,
        ...Object.values(p.socialLinks).filter((v): v is string => typeof v === 'string'),
      ]),
    );
  }
  for (const s of snapshot.skills) {
    index.set(s.id, join([s.name, s.category, s.proficiency]));
  }
  for (const e of snapshot.experiences) {
    index.set(
      e.id,
      join([
        e.role,
        e.company,
        e.location,
        e.workMode,
        formatPeriod(e.startDate, e.endDate, e.isCurrent),
        e.summary,
        e.achievements,
        e.techStack,
      ]),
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
        pr.teamSize ? `team: ${pr.teamSize}` : null,
        formatPeriod(pr.startDate, pr.endDate, pr.isCurrent),
        pr.liveUrl,
        pr.repoUrl,
      ]),
    );
  }
  for (const ed of snapshot.education) {
    index.set(ed.id, join([
      ed.institution,
      ed.degree,
      ed.fieldOfStudy,
      formatPeriod(ed.startDate, ed.endDate, ed.isCurrent),
      ed.highlights,
    ]));
  }
  for (const c of snapshot.certifications) {
    index.set(c.id, join([c.name, c.issuer, c.issueDate, c.expiryDate, c.credentialId]));
  }
  return index;
}

/** Remove prompt-format scaffolding ("(CORE|<uuid>)", "Tech:", "...") the model copies along. */
function stripPromptScaffolding(snippet: string): string {
  return snippet
    .replace(/\(?(?:CORE|PROFICIENT|EXPLORING)\|[0-9a-f-]{36}\)?/gi, ' ')
    .replace(/\[?(?:id:)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\]?/gi, ' ')
    .replace(/\b(?:Tech|Summary|Details|Description|Contributions|Achievements|Highlights|Links):/g, ' ')
    .replace(/…|\.{3}/g, ' ');
}

/**
 * A snippet is grounded when it is a verbatim substring of the source entity text, or when
 * at least 75% of its significant tokens appear there and it adds neither a number nor a
 * named technology the source does not contain.
 */
export function isSnippetGrounded(snippet: string, sourceText: string | undefined): boolean {
  if (!sourceText) return false;
  const cleaned = stripPromptScaffolding(snippet);
  const normalizedSnippet = normalizeForMatch(cleaned);
  const normalizedSource = normalizeForMatch(sourceText);
  if (normalizedSnippet.length > 0 && normalizedSource.includes(normalizedSnippet)) {
    return true;
  }

  const snippetTokens = Array.from(new Set(tokenizeForGrounding(cleaned)));
  if (snippetTokens.length === 0) return false;
  const sourceTokens = new Set(tokenizeForGrounding(sourceText));
  const missing = snippetTokens.filter((token) => !sourceTokens.has(token));
  if (missing.some((token) => /^\d/.test(token))) return false;
  if (1 - missing.length / snippetTokens.length < SNIPPET_MIN_TOKEN_OVERLAP) return false;

  const sourceTech = extractKnownTech(sourceText);
  return [...extractKnownTech(cleaned)].every((tech) => sourceTech.has(tech));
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
  importance: JdRequirementImportance,
  matchStatus: RequirementMatchStatus,
  isEntryCondition: boolean,
): { scoringWeight: number; excludedFromScore: boolean } {
  if (matchStatus === 'NOT_APPLICABLE' || isEntryCondition) {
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
  profileIndex: ProfileEvidenceIndex,
): {
  results: RequirementResult[];
  cappedCount: number;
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
  let cappedCount = 0;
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

    const yearsGate = evaluateMaximumYearsGate(req, profileIndex);

    if (yearsGate) {
      matchStatus = yearsGate.status;
      statusSource = 'RULE_COMPUTED';
      partialReason = null;
      missingAspect = null;
      gapNote = yearsGate.note;
    } else if (RULE_NOT_APPLICABLE_CATEGORIES.has(req.category)) {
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

      if (matchStatus === 'MATCHED' || matchStatus === 'PARTIALLY_MATCHED') {
        const boundIds = new Set(evidenceIds);
        const outcome = applyEvidenceRules(
          req,
          matchStatus,
          evidence.verifiedEvidenceMap.filter((item) => boundIds.has(item.evidenceId)),
          profileIndex,
        );
        if (outcome.reason) {
          cappedCount += 1;
          matchStatus = outcome.status;
          statusSource = 'RULE_CAPPED';
          if (matchStatus === 'PARTIALLY_MATCHED') {
            missingAspect = outcome.reason;
            partialReason ??= 'Some supporting evidence exists, but not enough for a full match.';
          } else {
            partialReason = null;
            missingAspect = null;
            gapNote = outcome.reason;
          }
        }
      }
    }

    if (matchStatus !== 'PARTIALLY_MATCHED') {
      partialReason = matchStatus === 'MATCHED' ? null : partialReason;
      missingAspect = matchStatus === 'MATCHED' ? null : missingAspect;
    }

    const isEntryCondition = isEntryConditionRequirement(req);
    const { scoringWeight, excludedFromScore } = computeScoringWeight(
      importance,
      matchStatus,
      isEntryCondition,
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
      anyOfKeywords: resolveAnyOfKeywords(req),
      track: req.track ?? null,
      isEntryCondition,
    });
  }

  return {
    results,
    cappedCount,
    synthesizedCount,
    downgradedCount,
    overrideCount,
    crossReferenceCount,
  };
}

/**
 * When the JD offers alternative tracks ("For Mobile", "For Frontend"), a candidate applies
 * to one of them. Score the best-supported track and exclude the others.
 */
function selectBestTrack(results: RequirementResult[]): {
  results: RequirementResult[];
  selectedTrack: string | null;
  evaluatedTracks: string[];
} {
  const totals = new Map<string, { label: string; credit: number; weight: number }>();
  for (const item of results) {
    if (!item.track) continue;
    const key = normalizeForMatch(item.track);
    const entry = totals.get(key) ?? { label: item.track, credit: 0, weight: 0 };
    const weight = IMPORTANCE_MULTIPLIER[item.importance];
    entry.credit += MATCH_CREDIT[item.matchStatus] * weight;
    entry.weight += weight;
    totals.set(key, entry);
  }
  const evaluatedTracks = [...totals.values()].map((entry) => entry.label);
  if (totals.size < 2) return { results, selectedTrack: null, evaluatedTracks };

  const [bestKey, best] = [...totals.entries()].reduce((a, b) =>
    b[1].credit / b[1].weight > a[1].credit / a[1].weight ? b : a,
  );
  return {
    selectedTrack: best.label,
    evaluatedTracks,
    results: results.map((item) =>
      !item.track || normalizeForMatch(item.track) === bestKey
        ? item
        : {
            ...item,
            matchStatus: 'NOT_APPLICABLE',
            statusSource: 'OTHER_TRACK',
            scoringWeight: 0,
            excludedFromScore: true,
            evidenceIds: [],
            partialReason: null,
            missingAspect: null,
            gapNote: `Belongs to the "${item.track}" track; this report scores the best-fitting track, "${best.label}".`,
          },
    ),
  };
}

// ---------------------------------------------------------------------------
// Scoring
// ---------------------------------------------------------------------------

function computeCategoryScoresAndOverall(
  results: RequirementResult[],
  assessment: LlmCompatibilityAssessment,
): {
  categoryScores: CategoryScoreItem[];
  rawScore: number;
  activeWeightSum: number;
} {
  const accumulators = new Map<ScoringCategory, CategoryAccumulator>();
  for (const category of ScoringCategoryValues) {
    accumulators.set(category, {
      mass: 0,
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
    acc.mass += IMPORTANCE_MULTIPLIER[item.importance];
    if (item.matchStatus === 'MATCHED') acc.matched += 1;
    else if (item.matchStatus === 'PARTIALLY_MATCHED') acc.partial += 1;
    else if (item.matchStatus === 'NOT_MET') acc.notMet += 1;
    else if (item.matchStatus === 'NOT_EVIDENCED') acc.notEvidenced += 1;
  }

  const categoryWeight = (category: ScoringCategory): number =>
    BASE_CATEGORY_WEIGHTS[category] *
    Math.min(1, accumulators.get(category)!.mass / CATEGORY_FULL_WEIGHT_MASS);

  // A model rationale written before the server changed a status may contradict the score.
  const adjustedCategories = new Set(
    results
      .filter((item) => !UNADJUSTED_SOURCES.has(item.statusSource))
      .map((item) => item.scoringCategory),
  );

  const rationaleByCategory = new Map<ScoringCategory, string>();
  for (const entry of assessment.categoryRationales) {
    if (!rationaleByCategory.has(entry.category) && !adjustedCategories.has(entry.category)) {
      const cleaned = cleanOptionalText(entry.rationale);
      if (cleaned) rationaleByCategory.set(entry.category, cleaned);
    }
  }

  let activeWeightSum = 0;
  for (const category of ScoringCategoryValues) {
    if (accumulators.get(category)!.denominator > 0) {
      activeWeightSum += categoryWeight(category);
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
    const baseWeight = categoryWeight(category);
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

  return {
    categoryScores,
    rawScore:
      activeWeightSum > 0 ? clampScore((weightedRatioSum / activeWeightSum) * 100) : 0,
    activeWeightSum,
  };
}

export interface MandatoryTally {
  total: number;
  missing: RequirementResult[];
  notMet: number;
  unverifiedEntryConditions: RequirementResult[];
}

function tallyMandatory(results: RequirementResult[]): MandatoryTally {
  const mandatory = results.filter(
    (r) => r.importance === 'MANDATORY' && r.matchStatus !== 'NOT_APPLICABLE',
  );
  const hard = mandatory.filter((r) => !r.excludedFromScore && HARD_CATEGORIES.has(r.category));
  return {
    total: hard.length,
    missing: hard.filter((r) => r.matchStatus === 'NOT_EVIDENCED' || r.matchStatus === 'NOT_MET'),
    notMet: mandatory.filter((r) => r.matchStatus === 'NOT_MET').length,
    unverifiedEntryConditions: mandatory.filter(
      (r) => r.isEntryCondition && r.matchStatus === 'NOT_EVIDENCED',
    ),
  };
}

/** Apply the strictest applicable ceiling so the number never contradicts the verdict. */
function applyScoreCaps(input: {
  rawScore: number;
  scoredCount: number;
  mandatory: MandatoryTally;
  confidenceLevel: AnalysisConfidence;
}): { overallScore: number; uncappedScore: number | null; scoreCapReason: string | null } {
  const caps: Array<{ max: number; reason: string }> = [];
  const { mandatory } = input;

  if (input.scoredCount > 0 && input.scoredCount < MIN_SCORED_REQUIREMENTS_FOR_FULL_CONFIDENCE) {
    caps.push({
      max: TINY_JD_SCORE_CAP,
      reason: `the JD only produced ${input.scoredCount} scored requirement(s) (< ${MIN_SCORED_REQUIREMENTS_FOR_FULL_CONFIDENCE})`,
    });
  }
  const missingCap = verdictForMissingMandatory(mandatory);
  if (missingCap !== 'STRONG_YES') {
    caps.push({
      max: VERDICT_MAX_SCORE[missingCap],
      reason: `${mandatory.missing.length} of ${mandatory.total} mandatory requirement(s) have no proof or are not met`,
    });
  }
  if (mandatory.notMet > 0) {
    caps.push({
      max: VERDICT_MAX_SCORE.STRETCH,
      reason: `${mandatory.notMet} mandatory requirement(s) are not met`,
    });
  }
  caps.push({
    max: CONFIDENCE_SCORE_CAP[input.confidenceLevel],
    reason: `confidence is ${input.confidenceLevel}`,
  });

  const strictest = caps.reduce((a, b) => (b.max < a.max ? b : a));
  if (input.rawScore <= strictest.max) {
    return { overallScore: input.rawScore, uncappedScore: null, scoreCapReason: null };
  }
  return {
    overallScore: strictest.max,
    uncappedScore: input.rawScore,
    scoreCapReason: `Score capped at ${strictest.max}/100 (from ${input.rawScore}/100) because ${strictest.reason}.`,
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

/** Top of each verdict's score band. */
const VERDICT_MAX_SCORE: Readonly<Record<ApplicationVerdict, number>> = {
  STRONG_YES: 100,
  YES_WITH_TAILORING: 79,
  STRETCH: 64,
  NOT_RECOMMENDED_YET: 44,
};

/** Missing any hard mandatory requirement rules out STRONG_YES; missing many rules out more. */
function verdictForMissingMandatory(
  mandatory: Pick<MandatoryTally, 'total' | 'missing'>,
): ApplicationVerdict {
  const missing = mandatory.missing.length;
  if (missing === 0) return 'STRONG_YES';
  const ratio = missing / mandatory.total;
  if (ratio > 0.5) return 'NOT_RECOMMENDED_YET';
  if (missing >= 2 && ratio >= 1 / 3) return 'STRETCH';
  return 'YES_WITH_TAILORING';
}

/**
 * The model verdict may only be lowered (never raised) by deterministic caps: score band,
 * missing or unmet mandatory requirements, unconfirmed entry conditions, and LOW confidence.
 */
export function reconcileVerdict(input: {
  modelVerdict: ApplicationVerdict;
  overallScore: number;
  mandatoryNotMetCount: number;
  confidenceLevel: AnalysisConfidence;
  missingMandatory?: Pick<MandatoryTally, 'total' | 'missing'>;
  unverifiedEntryConditionCount?: number;
}): { verdict: ApplicationVerdict; reason: string | null } {
  let cap = verdictCapForScore(input.overallScore);
  const reasons: string[] =
    VERDICT_RANK[cap] < VERDICT_RANK[input.modelVerdict]
      ? [`score ${input.overallScore}/100 caps at ${cap}`]
      : [];

  if (input.mandatoryNotMetCount > 0) {
    cap = minVerdict(cap, 'STRETCH');
    reasons.push(`${input.mandatoryNotMetCount} mandatory requirement(s) NOT_MET caps at STRETCH`);
  }
  if (input.missingMandatory && input.missingMandatory.missing.length > 0) {
    const missingCap = verdictForMissingMandatory(input.missingMandatory);
    cap = minVerdict(cap, missingCap);
    reasons.push(
      `${input.missingMandatory.missing.length}/${input.missingMandatory.total} mandatory requirement(s) without proof caps at ${missingCap}`,
    );
  }
  if ((input.unverifiedEntryConditionCount ?? 0) > 0) {
    cap = minVerdict(cap, 'YES_WITH_TAILORING');
    reasons.push(
      `${input.unverifiedEntryConditionCount} unconfirmed mandatory entry condition(s) caps at YES_WITH_TAILORING`,
    );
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
  profileIndex: ProfileEvidenceIndex,
): TechnicalSkillsGapAnalysis {
  const buckets = { matched: [] as string[], partial: [] as string[], missing: [] as string[] };
  const seen = new Set<string>();
  const push = (bucket: keyof typeof buckets, label: string) => {
    const key = normalizeForMatch(label);
    if (seen.has(key)) return;
    seen.add(key);
    buckets[bucket].push(label);
  };

  // Each skill is judged on its own proof: meeting "Java, Kotlin or TypeScript" through
  // TypeScript must never list Java as a matched skill, nor as a missing one.
  const classified = results
    .filter((item) => item.category === 'TECHNICAL_SKILL' && !item.excludedFromScore)
    .flatMap((item): Array<{ label: string; bucket: keyof typeof buckets }> => {
      const fallbackBucket =
        item.matchStatus === 'MATCHED'
          ? 'matched'
          : item.matchStatus === 'PARTIALLY_MATCHED'
            ? 'partial'
            : 'missing';
      if (item.keywords.length === 0) {
        return [{ label: truncate(item.statement, 80), bucket: fallbackBucket }];
      }
      const { byKeyword } = requirementKeywordSupport(item, profileIndex);
      const anyOf = new Set(item.anyOfKeywords ?? []);
      const anyOfCovered = [...anyOf].some((keyword) => (byKeyword.get(keyword) ?? 0) > 0);
      return item.keywords.flatMap((label): Array<{ label: string; bucket: keyof typeof buckets }> => {
        const support = byKeyword.get(label) ?? 0;
        if (support === 0) {
          return anyOf.has(label) && anyOfCovered ? [] : [{ label, bucket: 'missing' }];
        }
        if (fallbackBucket === 'missing') return [{ label, bucket: 'missing' }];
        return [{ label, bucket: support === 1 ? 'matched' : 'partial' }];
      });
    });
  // Order matters: a label already matched is not repeated as partial/missing.
  for (const bucket of ['matched', 'partial', 'missing'] as const) {
    classified.filter((entry) => entry.bucket === bucket).forEach((entry) => push(bucket, entry.label));
  }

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

/** Keep only strengths citing verified evidence of a requirement that is still (partly) met. */
function filterGroundedStrengths(
  strengths: string[],
  evidence: EvidenceVerification,
  resultByReqId: Map<string, RequirementResult>,
): string[] {
  const isLive = (evidenceId: string): boolean => {
    const reqId = evidence.evidenceReqById.get(evidenceId);
    const status = reqId ? resultByReqId.get(reqId)?.matchStatus : undefined;
    return status === 'MATCHED' || status === 'PARTIALLY_MATCHED';
  };
  return strengths
    .map((s) => s.trim())
    .filter((s) => (s.match(EVIDENCE_REF_PATTERN) ?? []).some(isLive));
}

/** Guarantee every unproven mandatory requirement is visible as a weakness. */
function reconcileWeaknesses(weaknesses: string[], results: RequirementResult[]): string[] {
  const cleaned = weaknesses.map((w) => w.trim()).filter(Boolean);
  const mentioned = cleaned.join(' ');
  const added = results
    .filter(
      (r) =>
        r.importance === 'MANDATORY' &&
        (r.matchStatus === 'NOT_EVIDENCED' || r.matchStatus === 'NOT_MET') &&
        !mentioned.includes(r.reqId),
    )
    .map(
      (r) =>
        `[${r.reqId}] ${r.matchStatus === 'NOT_MET' ? 'Not met' : 'No proof in the portfolio'}: ${truncate(r.statement, 160)}`,
    );
  return [...added, ...cleaned];
}

const VERDICT_TEXT: Readonly<Record<ApplicationVerdict, string>> = {
  STRONG_YES: 'Strong match — apply.',
  YES_WITH_TAILORING: 'Reasonable match — apply with a tailored CV and address the gaps.',
  STRETCH: 'Stretch application — important requirements are not proven yet.',
  NOT_RECOMMENDED_YET: 'Not recommended yet — too many requirements are unproven or unmet.',
};

/** Replaces model prose that was written before the server changed statuses or the verdict. */
function buildDeterministicSummary(
  results: RequirementResult[],
  overallScore: number,
  verdict: ApplicationVerdict,
): { summary: string; verdict: string } {
  const scored = results.filter((r) => !r.excludedFromScore);
  const of = (status: RequirementMatchStatus) => scored.filter((r) => r.matchStatus === status);
  const list = (items: RequirementResult[]) =>
    items.slice(0, 3).map((r) => `${r.reqId} ${truncate(r.statement, 90)}`).join('; ');
  const matched = of('MATCHED');
  const gaps = [...of('NOT_MET'), ...of('NOT_EVIDENCED')].sort(
    (a, b) => IMPORTANCE_MULTIPLIER[b.importance] - IMPORTANCE_MULTIPLIER[a.importance],
  );
  return {
    summary: [
      `After evidence verification, ${matched.length} of ${scored.length} scored requirements are fully proven, ${of('PARTIALLY_MATCHED').length} partially, and ${gaps.length} are unproven or unmet.`,
      matched.length > 0 ? `Best proven: ${list(matched)}.` : null,
      gaps.length > 0 ? `Main gaps: ${list(gaps)}.` : null,
    ]
      .filter(Boolean)
      .join(' '),
    verdict: `${VERDICT_TEXT[verdict]} (${overallScore}/100)`,
  };
}

/** A gap worth advice: scored and not fully proven. Met requirements and other tracks are not. */
function isOpenGap(result: RequirementResult): boolean {
  return !result.excludedFromScore && result.matchStatus !== 'MATCHED';
}

/** Drop advice that only concerns requirements the candidate already meets or that were not scored. */
function filterRecommendations(
  recommendations: string[],
  resultByReqId: Map<string, RequirementResult>,
): string[] {
  return recommendations.filter((text) => {
    const cited = (text.match(/REQ-\d+/g) ?? []).flatMap((id) => resultByReqId.get(id) ?? []);
    return (
      cited.length === 0 ||
      cited.some((r) => isOpenGap(r) || (r.isEntryCondition && r.matchStatus !== 'MATCHED'))
    );
  });
}

/**
 * The model writes its roadmap before the server lowers statuses, so it misses exactly the gaps it
 * overrated. Add a step for every technical gap that no remaining step covers.
 */
function completeRoadmap(
  steps: SkillRoadmapItem[],
  results: RequirementResult[],
  profileIndex: ProfileEvidenceIndex,
): SkillRoadmapItem[] {
  const covered = new Set(steps.flatMap((step) => step.relatedReqIds));
  const added = results
    .filter((r) => r.category === 'TECHNICAL_SKILL' && isOpenGap(r) && !covered.has(r.reqId))
    .flatMap((r): SkillRoadmapItem[] => {
      const { byKeyword, missing } = requirementKeywordSupport(r, profileIndex);
      const onlyListed = r.keywords.filter((keyword) => byKeyword.get(keyword) === 0.5);
      const skills = missing.length > 0 ? missing : onlyListed;
      if (skills.length === 0) return [];
      const label = skills.join(', ');
      const isMandatory = r.importance === 'MANDATORY';
      return [
        {
          skill: label,
          reason:
            missing.length > 0
              ? `The JD asks for this, but no portfolio entry mentions it: "${truncate(r.statement, 160)}"`
              : `The portfolio lists this without showing where it was used: "${truncate(r.statement, 160)}"`,
          relatedReqIds: [r.reqId],
          priority: isMandatory ? 'HIGH' : 'MEDIUM',
          prerequisiteKnowledge: 'If you already know this, skip studying and only add the proof.',
          expectedOutcome: `A project, experience, or education entry that names ${label} and says what you did with it.`,
          learningOrder: 1,
          classification: isMandatory ? 'CORE_FOR_JD' : 'SUPPORTING',
        },
      ];
    });
  const priorityRank = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;
  return [...steps, ...added]
    .sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority])
    .map((step, index) => ({ ...step, learningOrder: index + 1 }));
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
      // Drop steps that no longer address an open gap.
      if (
        hadRefs &&
        relatedReqIds.length > 0 &&
        !relatedReqIds.some((id) => isOpenGap(resultByReqId.get(id)!))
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
  cappedCount: number;
  mandatory: MandatoryTally;
  selectedTrack: string | null;
  evaluatedTracks: string[];
  fallbackFromModel: string | null;
  evaluatorModel: string | null;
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
  if (params.cappedCount > 0) {
    warnings.push(
      `${params.cappedCount} model rating(s) were lowered because the evidence was too weak, unrelated, or contradicted by your portfolio.`,
    );
  }
  if (params.fallbackFromModel) {
    warnings.push(
      `The primary model (${params.fallbackFromModel}) was unavailable, so the weaker fallback ${params.evaluatorModel ?? 'model'} wrote this analysis; re-analyze later for a more reliable reading.`,
    );
  }
  if (params.selectedTrack) {
    warnings.push(
      `This JD offers ${params.evaluatedTracks.length} tracks (${params.evaluatedTracks.join(', ')}); only your best fit, "${params.selectedTrack}", was scored.`,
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

  const eligibility = results.filter((r) => r.isEntryCondition);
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
    params.cappedCount / scored.length > 0.5 ||
    rejectedEvidence >= 3
  ) {
    confidenceLevel = 'LOW';
  } else if (
    notEvidencedRatio > 0.15 ||
    snapshot.projects.length === 0 ||
    rejectedEvidence > 0 ||
    params.downgradedCount > 0 ||
    params.cappedCount > 0 ||
    params.synthesizedCount > 0 ||
    params.overrideCount > 0 ||
    params.mandatory.unverifiedEntryConditions.length > 0 ||
    params.fallbackFromModel !== null
  ) {
    confidenceLevel = 'MEDIUM';
  }

  return { confidenceLevel, warnings };
}

function buildScoreExplanation(
  overallScore: number,
  categoryScores: CategoryScoreItem[],
  results: RequirementResult[],
  scoreCapReason: string | null,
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

  return `Deterministic weighted score is ${overallScore}/100 across ${scored.length} scored requirements (${count('MATCHED')} matched, ${count('PARTIALLY_MATCHED')} partial, ${count('NOT_EVIDENCED')} not evidenced, ${count('NOT_MET')} not met); ${excluded} requirement(s) excluded from scoring (administrative / eligibility / n/a).${scoreCapReason ? ` ${scoreCapReason}` : ''}${activeSummary ? ` Active weights: ${activeSummary}.` : ''}`;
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
  now?: Date;
  /** Telemetry of the call that produced the assessment, to surface fallback-model runs. */
  evaluator?: { model: string; fallbackFromModel?: string };
}): DeterministicReportResult {
  const requirementById = new Map(
    input.structuredJd.requirements.map((req) => [req.reqId, req]),
  );
  const structuredJdHash = computeStructuredJdHash(input.structuredJd);

  const sourceTextIndex = buildSnapshotSourceTextIndex(input.snapshot);
  const profileIndex = buildProfileEvidenceIndex(
    input.snapshot,
    sourceTextIndex,
    input.now ?? new Date(),
  );
  const evidence = verifyEvidenceItems(
    input.assessment,
    requirementById,
    input.validSourceIds,
    sourceTextIndex,
  );

  const normalized = normalizeEvaluations(
    input.structuredJd.requirements,
    input.assessment.requirementEvaluations,
    evidence,
    profileIndex,
  );
  const { results, selectedTrack, evaluatedTracks } = selectBestTrack(normalized.results);
  const resultByReqId = new Map(results.map((r) => [r.reqId, r]));
  const mandatory = tallyMandatory(results);

  const { categoryScores, rawScore, activeWeightSum } = computeCategoryScoresAndOverall(
    results,
    input.assessment,
  );

  const draftItems = countDraftItems(input.snapshot);
  const fallbackFromModel = input.evaluator?.fallbackFromModel ?? null;
  const insufficientDataWarnings = buildInsufficientDataWarnings({
    snapshot: input.snapshot,
    results,
    activeWeightSum,
    evidence,
    downgradedCount: normalized.downgradedCount,
    synthesizedCount: normalized.synthesizedCount,
    overrideCount: normalized.overrideCount,
    crossReferenceCount: normalized.crossReferenceCount,
    cappedCount: normalized.cappedCount,
    mandatory,
    selectedTrack,
    evaluatedTracks,
    fallbackFromModel,
    evaluatorModel: input.evaluator?.model ?? null,
    draftItems,
  });

  const { overallScore, uncappedScore, scoreCapReason } = applyScoreCaps({
    rawScore,
    scoredCount: results.filter((r) => !r.excludedFromScore).length,
    mandatory,
    confidenceLevel: insufficientDataWarnings.confidenceLevel,
  });
  if (scoreCapReason) insufficientDataWarnings.warnings.push(scoreCapReason);

  const modelVerdict = input.assessment.applicationRecommendations.shouldApply;
  const verdict = reconcileVerdict({
    modelVerdict,
    overallScore,
    mandatoryNotMetCount: mandatory.notMet,
    confidenceLevel: insufficientDataWarnings.confidenceLevel,
    missingMandatory: mandatory,
    unverifiedEntryConditionCount: mandatory.unverifiedEntryConditions.length,
  });
  if (verdict.reason) {
    insufficientDataWarnings.warnings.push(verdict.reason);
  }

  // Model prose describes the model's own ratings; drop it once the server changed them.
  const narrativeIsOutdated =
    verdict.reason !== null ||
    normalized.cappedCount +
      normalized.downgradedCount +
      normalized.overrideCount +
      normalized.synthesizedCount >
      0;
  const deterministicSummary = buildDeterministicSummary(results, overallScore, verdict.verdict);

  const report = CompatibilityReportSchema.parse({
    schemaVersion: CAREER_AI_SCHEMA_VERSION,
    executiveSummary: narrativeIsOutdated
      ? deterministicSummary
      : input.assessment.executiveSummary,
    overallScore: {
      score: overallScore,
      explanation: buildScoreExplanation(overallScore, categoryScores, results, scoreCapReason),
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
      profileIndex,
    ),
    projectRelevanceAnalysis: input.assessment.projectRelevanceAnalysis,
    educationCertificationMatch: input.assessment.educationCertificationMatch,
    languageSoftSkillsAssessment: input.assessment.languageSoftSkillsAssessment,
    strengths: filterGroundedStrengths(input.assessment.strengths, evidence, resultByReqId),
    weaknesses: reconcileWeaknesses(input.assessment.weaknesses, results),
    improvementRecommendations: filterRecommendations(
      input.assessment.improvementRecommendations,
      resultByReqId,
    ),
    skillDevelopmentRoadmap: completeRoadmap(
      sanitizeRoadmap(input.assessment.skillDevelopmentRoadmap, resultByReqId),
      results,
      profileIndex,
    ),
    applicationRecommendations: {
      ...input.assessment.applicationRecommendations,
      shouldApply: verdict.verdict,
      ...(narrativeIsOutdated ? { summary: deterministicSummary.verdict } : {}),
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
      selectedTrack,
      evaluatedTracks,
      fallbackFromModel,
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
    task: 'COMPATIBILITY_ANALYSIS',
    schemaName: 'LlmCompatibilityAssessment',
    schema: LlmCompatibilityAssessmentSchema,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    promptVersion: prompt.promptVersion,
    modelTier: 'primary',
    // Scoring must repeat as closely as possible; see gate 3a in `docs/test-strategy.md`.
    temperature: 0,
    maxOutputTokens: 8192,
  });

  return {
    assessment: result.data,
    usage: result.usage,
  };
}
