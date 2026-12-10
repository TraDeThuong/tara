import {
  CAREER_AI_SCHEMA_VERSION,
  CompatibilityReportSchema,
  LlmCompatibilityAssessmentSchema,
  ScoringCategoryValues,
  type AnalysisConfidence,
  type CategoryScoreItem,
  type CompatibilityReport,
  type EvidenceItem,
  type EvidenceSourceType,
  type JdRequirementCategory,
  type JdRequirementImportance,
  type LlmCompatibilityAssessment,
  type LlmRequirementEvaluation,
  type RequirementMatchStatus,
  type ScoringCategory,
  type SkillRoadmapItem,
  type StructuredJd,
  type StructuredRequirement,
} from '@tara/contracts';
import {
  buildCompatibilityAnalysisPrompt,
  getLlmProvider,
  type LlmProvider,
  type LlmUsageTelemetry,
} from '../llm/index.js';
import {
  isValidSnapshotSourceId,
  type ProfileSnapshot,
} from './profile-snapshot.port.js';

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

export interface LlmCompatibilityEvaluationResult {
  assessment: LlmCompatibilityAssessment;
  usage: LlmUsageTelemetry;
}

export interface DeterministicReportResult {
  report: CompatibilityReport;
  overallScore: number;
  confidenceLevel: AnalysisConfidence;
  categoryScores: CategoryScoreItem[];
}

interface NormalizedEvaluation {
  req: StructuredRequirement;
  scoringCategory: ScoringCategory;
  effectiveImportance: JdRequirementImportance;
  weight: number;
  matchStatus: RequirementMatchStatus;
  evidenceIds: string[];
  partialReason: string | null;
  missingAspect: string | null;
  gapNote: string | null;
}

interface CategoryAccumulator {
  numerator: number;
  denominator: number;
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

function verifyEvidenceItems(
  assessment: LlmCompatibilityAssessment,
  requirementById: Map<string, StructuredRequirement>,
  validSourceIds: Map<string, EvidenceSourceType>,
): {
  verifiedEvidenceMap: EvidenceItem[];
  validEvidenceIds: Set<string>;
  evidenceIdsByReqId: Map<string, string[]>;
  strippedEvidenceCount: number;
} {
  const verifiedEvidenceMap: EvidenceItem[] = [];
  const validEvidenceIds = new Set<string>();
  const evidenceIdsByReqId = new Map<string, string[]>();
  let strippedEvidenceCount = 0;

  for (const item of assessment.evidenceMap) {
    const trimmedEvidenceId = item.evidenceId.trim();
    const trimmedReqId = item.requirementId.trim();
    const trimmedSourceId = item.sourceId.trim();
    const trimmedSnippet = item.quotedSnippet.trim();
    const trimmedExplanation = item.connectionExplanation.trim();

    if (
      !trimmedEvidenceId ||
      !trimmedSnippet ||
      !trimmedExplanation ||
      validEvidenceIds.has(trimmedEvidenceId) ||
      !requirementById.has(trimmedReqId) ||
      !isValidSnapshotSourceId(validSourceIds, trimmedSourceId, item.sourceType)
    ) {
      strippedEvidenceCount += 1;
      continue;
    }

    const sanitized: EvidenceItem = {
      evidenceId: trimmedEvidenceId,
      requirementId: trimmedReqId,
      sourceType: item.sourceType,
      sourceId: trimmedSourceId,
      quotedSnippet: trimmedSnippet,
      connectionExplanation: trimmedExplanation,
    };

    verifiedEvidenceMap.push(sanitized);
    validEvidenceIds.add(trimmedEvidenceId);

    const existingList = evidenceIdsByReqId.get(trimmedReqId);
    if (existingList) {
      existingList.push(trimmedEvidenceId);
    } else {
      evidenceIdsByReqId.set(trimmedReqId, [trimmedEvidenceId]);
    }
  }

  return {
    verifiedEvidenceMap,
    validEvidenceIds,
    evidenceIdsByReqId,
    strippedEvidenceCount,
  };
}

function normalizeEvaluations(
  requirements: StructuredRequirement[],
  llmEvaluations: LlmRequirementEvaluation[],
  validEvidenceIds: Set<string>,
  evidenceIdsByReqId: Map<string, string[]>,
): {
  evaluations: NormalizedEvaluation[];
  synthesizedCount: number;
  downgradedCount: number;
} {
  const llmEvalByReqId = new Map<string, LlmRequirementEvaluation>();
  for (const evaluation of llmEvaluations) {
    const key = evaluation.reqId.trim();
    if (!llmEvalByReqId.has(key)) {
      llmEvalByReqId.set(key, evaluation);
    }
  }

  const evaluations: NormalizedEvaluation[] = [];
  let synthesizedCount = 0;
  let downgradedCount = 0;

  for (const req of requirements) {
    const scoringCategory = REQUIREMENT_TO_SCORING_CATEGORY[req.category];
    const effectiveImportance: JdRequirementImportance =
      req.originType === 'INFERRED' ? 'PREFERRED' : req.importance;
    const weight = IMPORTANCE_MULTIPLIER[effectiveImportance];

    const rawEval = llmEvalByReqId.get(req.reqId);
    if (!rawEval) {
      synthesizedCount += 1;
      evaluations.push({
        req,
        scoringCategory,
        effectiveImportance,
        weight,
        matchStatus: 'NOT_EVIDENCED',
        evidenceIds: [],
        partialReason: null,
        missingAspect: null,
        gapNote: 'Requirement was not evaluated by the model and was marked NOT_EVIDENCED.',
      });
      continue;
    }

    const resolvedEvidenceIds: string[] = [];
    const seenEvidenceIds = new Set<string>();
    for (const id of rawEval.evidenceIds) {
      const trimmed = id.trim();
      if (validEvidenceIds.has(trimmed) && !seenEvidenceIds.has(trimmed)) {
        seenEvidenceIds.add(trimmed);
        resolvedEvidenceIds.push(trimmed);
      }
    }

    for (const mappedId of evidenceIdsByReqId.get(req.reqId) ?? []) {
      if (!seenEvidenceIds.has(mappedId)) {
        seenEvidenceIds.add(mappedId);
        resolvedEvidenceIds.push(mappedId);
      }
    }

    let matchStatus = rawEval.matchStatus;
    let partialReason = cleanOptionalText(rawEval.partialReason);
    let missingAspect = cleanOptionalText(rawEval.missingAspect);
    let gapNote = cleanOptionalText(rawEval.gapNote);

    // Anti-fabrication guardrail: a positive match without any verified snapshot evidence
    // cannot inflate the deterministic score.
    if (
      (matchStatus === 'MATCHED' || matchStatus === 'PARTIALLY_MATCHED') &&
      resolvedEvidenceIds.length === 0
    ) {
      downgradedCount += 1;
      matchStatus = 'NOT_EVIDENCED';
      partialReason = null;
      missingAspect = null;
      gapNote = appendNote(
        gapNote,
        'Downgraded to NOT_EVIDENCED because no valid snapshot evidence ID supported this claim.',
      );
    }

    evaluations.push({
      req,
      scoringCategory,
      effectiveImportance,
      weight,
      matchStatus,
      evidenceIds: resolvedEvidenceIds,
      partialReason,
      missingAspect,
      gapNote,
    });
  }

  return { evaluations, synthesizedCount, downgradedCount };
}

function computeCategoryScoresAndOverall(
  evaluations: NormalizedEvaluation[],
  assessment: LlmCompatibilityAssessment,
): {
  categoryScores: CategoryScoreItem[];
  overallScore: number;
  activeWeightSum: number;
} {
  const accumulators = new Map<ScoringCategory, CategoryAccumulator>();
  for (const category of ScoringCategoryValues) {
    accumulators.set(category, { numerator: 0, denominator: 0 });
  }

  for (const item of evaluations) {
    const acc = accumulators.get(item.scoringCategory)!;
    switch (item.matchStatus) {
      case 'MATCHED':
        acc.numerator += 1.0 * item.weight;
        acc.denominator += item.weight;
        break;
      case 'PARTIALLY_MATCHED':
        acc.numerator += 0.5 * item.weight;
        acc.denominator += item.weight;
        break;
      case 'NOT_MET':
        acc.denominator += item.weight;
        break;
      case 'NOT_EVIDENCED':
        if (item.effectiveImportance === 'MANDATORY') {
          acc.denominator += item.weight;
        }
        break;
      case 'NOT_APPLICABLE':
        break;
    }
  }

  const rationaleByCategory = new Map<ScoringCategory, string>();
  for (const entry of assessment.categoryRationales) {
    if (!rationaleByCategory.has(entry.category)) {
      const cleaned = cleanOptionalText(entry.rationale);
      if (cleaned) {
        rationaleByCategory.set(entry.category, cleaned);
      }
    }
  }

  let activeWeightSum = 0;
  const rawCategories: Array<{
    category: ScoringCategory;
    status: 'ACTIVE' | 'NOT_APPLICABLE';
    score: number;
    rationale: string;
  }> = [];

  for (const category of ScoringCategoryValues) {
    const acc = accumulators.get(category)!;
    const llmRationale = rationaleByCategory.get(category);

    if (acc.denominator <= 0) {
      rawCategories.push({
        category,
        status: 'NOT_APPLICABLE',
        score: 0,
        rationale:
          llmRationale ?? 'No applicable requirements in this category for this JD.',
      });
    } else {
      activeWeightSum += BASE_CATEGORY_WEIGHTS[category];
      rawCategories.push({
        category,
        status: 'ACTIVE',
        score: clampScore((acc.numerator / acc.denominator) * 100),
        rationale:
          llmRationale ??
          `Computed deterministically from ${formatCategoryName(category)} requirement evaluations.`,
      });
    }
  }

  let weightedScoreSum = 0;
  const categoryScores: CategoryScoreItem[] = rawCategories.map((entry) => {
    if (entry.status === 'NOT_APPLICABLE' || activeWeightSum <= 0) {
      return {
        category: entry.category,
        weightEffective: 0,
        score: 0,
        status: 'NOT_APPLICABLE',
        rationale: entry.rationale,
      };
    }

    const baseWeight = BASE_CATEGORY_WEIGHTS[entry.category];
    const weightEffective = Number((baseWeight / activeWeightSum).toFixed(4));
    weightedScoreSum += entry.score * baseWeight;

    return {
      category: entry.category,
      weightEffective,
      score: entry.score,
      status: 'ACTIVE',
      rationale: entry.rationale,
    };
  });

  const overallScore =
    activeWeightSum > 0 ? clampScore(weightedScoreSum / activeWeightSum) : 0;

  return { categoryScores, overallScore, activeWeightSum };
}

function buildInsufficientDataWarnings(params: {
  snapshot: ProfileSnapshot;
  evaluations: NormalizedEvaluation[];
  activeWeightSum: number;
  strippedEvidenceCount: number;
  downgradedCount: number;
  synthesizedCount: number;
}): {
  confidenceLevel: AnalysisConfidence;
  warnings: string[];
} {
  const {
    snapshot,
    evaluations,
    activeWeightSum,
    strippedEvidenceCount,
    downgradedCount,
    synthesizedCount,
  } = params;

  const warnings: string[] = [];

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

  if (activeWeightSum <= 0) {
    warnings.push(
      'No JD requirements produced an active scoring denominator (all requirements were optional NOT_EVIDENCED or NOT_APPLICABLE).',
    );
  }
  if (strippedEvidenceCount > 0) {
    warnings.push(
      `${strippedEvidenceCount} evidence reference(s) from the model failed canonical snapshot UUID/reqId verification and were stripped.`,
    );
  }
  if (downgradedCount > 0) {
    warnings.push(
      `${downgradedCount} requirement evaluation(s) lacked verified snapshot evidence IDs and were conservatively downgraded to NOT_EVIDENCED.`,
    );
  }
  if (synthesizedCount > 0) {
    warnings.push(
      `${synthesizedCount} JD requirement(s) were omitted by the model and defaulted to NOT_EVIDENCED.`,
    );
  }

  const notEvidencedItems = evaluations.filter(
    (item) => item.matchStatus === 'NOT_EVIDENCED',
  );
  if (notEvidencedItems.length > 0) {
    const listed = notEvidencedItems
      .slice(0, 6)
      .map((item) => {
        const snippet =
          item.req.statement.length > 90
            ? `${item.req.statement.slice(0, 87)}...`
            : item.req.statement;
        return `${item.req.reqId} (${item.effectiveImportance}): ${snippet}`;
      })
      .join('; ');
    const overflow =
      notEvidencedItems.length > 6
        ? ` (+${notEvidencedItems.length - 6} more)`
        : '';
    warnings.push(
      `Portfolio lacks explicit evidence for ${notEvidencedItems.length} requirement(s) — add proof if applicable rather than assuming a gap: ${listed}${overflow}.`,
    );
  }

  const applicableCount = evaluations.filter(
    (item) => item.matchStatus !== 'NOT_APPLICABLE',
  ).length;
  const notEvidencedRatio =
    applicableCount > 0 ? notEvidencedItems.length / applicableCount : 1;

  let confidenceLevel: AnalysisConfidence = 'HIGH';
  if (
    applicableCount === 0 ||
    activeWeightSum <= 0 ||
    !snapshot.profile ||
    (snapshot.experiences.length === 0 && snapshot.projects.length === 0) ||
    notEvidencedRatio > 0.35 ||
    strippedEvidenceCount >= 3
  ) {
    confidenceLevel = 'LOW';
  } else if (
    notEvidencedRatio > 0.15 ||
    snapshot.projects.length === 0 ||
    strippedEvidenceCount > 0 ||
    downgradedCount > 0
  ) {
    confidenceLevel = 'MEDIUM';
  }

  return { confidenceLevel, warnings };
}

function buildScoreExplanation(
  overallScore: number,
  categoryScores: CategoryScoreItem[],
  evaluations: NormalizedEvaluation[],
): string {
  const counts = {
    matched: 0,
    partial: 0,
    notEvidenced: 0,
    notMet: 0,
    notApplicable: 0,
  };

  for (const item of evaluations) {
    switch (item.matchStatus) {
      case 'MATCHED':
        counts.matched += 1;
        break;
      case 'PARTIALLY_MATCHED':
        counts.partial += 1;
        break;
      case 'NOT_EVIDENCED':
        counts.notEvidenced += 1;
        break;
      case 'NOT_MET':
        counts.notMet += 1;
        break;
      case 'NOT_APPLICABLE':
        counts.notApplicable += 1;
        break;
    }
  }

  const activeSummary = categoryScores
    .filter((cat) => cat.status === 'ACTIVE')
    .map(
      (cat) =>
        `${formatCategoryName(cat.category)} ${cat.score}/100 (${Math.round(cat.weightEffective * 100)}%)`,
    )
    .join(', ');

  return `Deterministic weighted score is ${overallScore}/100 across ${evaluations.length} structured requirements (${counts.matched} matched, ${counts.partial} partial, ${counts.notEvidenced} not evidenced, ${counts.notMet} not met, ${counts.notApplicable} n/a).${activeSummary ? ` Active weights: ${activeSummary}.` : ''}`;
}

/**
 * Deterministically verify evidence grounding, compute weighted category & overall scores,
 * derive sections 2, 3, 4, 5, 6, and 18, and validate the complete 18-section report.
 */
export function buildDeterministicCompatibilityReport(input: {
  structuredJd: StructuredJd;
  assessment: LlmCompatibilityAssessment;
  snapshot: ProfileSnapshot;
  validSourceIds: Map<string, EvidenceSourceType>;
}): DeterministicReportResult {
  const requirementById = new Map(
    input.structuredJd.requirements.map((req) => [req.reqId, req]),
  );

  const {
    verifiedEvidenceMap,
    validEvidenceIds,
    evidenceIdsByReqId,
    strippedEvidenceCount,
  } = verifyEvidenceItems(input.assessment, requirementById, input.validSourceIds);

  const { evaluations, synthesizedCount, downgradedCount } = normalizeEvaluations(
    input.structuredJd.requirements,
    input.assessment.requirementEvaluations,
    validEvidenceIds,
    evidenceIdsByReqId,
  );

  const { categoryScores, overallScore, activeWeightSum } =
    computeCategoryScoresAndOverall(evaluations, input.assessment);

  const matchedRequirements = evaluations
    .filter((item) => item.matchStatus === 'MATCHED')
    .map((item) => ({
      reqId: item.req.reqId,
      statement: item.req.statement,
      evidenceIds: item.evidenceIds,
    }));

  const partialMatches = evaluations
    .filter((item) => item.matchStatus === 'PARTIALLY_MATCHED')
    .map((item) => ({
      reqId: item.req.reqId,
      statement: item.req.statement,
      partialReason: item.partialReason,
      missingAspect: item.missingAspect,
    }));

  const missingRequirements = evaluations
    .filter(
      (item): item is NormalizedEvaluation & { matchStatus: 'NOT_EVIDENCED' | 'NOT_MET' } =>
        item.matchStatus === 'NOT_EVIDENCED' || item.matchStatus === 'NOT_MET',
    )
    .map((item) => ({
      reqId: item.req.reqId,
      statement: item.req.statement,
      matchStatus: item.matchStatus,
      importance: item.effectiveImportance,
      gapNote: item.gapNote,
    }));

  const insufficientDataWarnings = buildInsufficientDataWarnings({
    snapshot: input.snapshot,
    evaluations,
    activeWeightSum,
    strippedEvidenceCount,
    downgradedCount,
    synthesizedCount,
  });

  const sortedRoadmap: SkillRoadmapItem[] = [...input.assessment.skillDevelopmentRoadmap]
    .sort((a, b) => a.learningOrder - b.learningOrder)
    .map((item, index) => ({
      ...item,
      learningOrder: index + 1,
    }));

  const report = CompatibilityReportSchema.parse({
    schemaVersion: CAREER_AI_SCHEMA_VERSION,
    executiveSummary: input.assessment.executiveSummary,
    overallScore: {
      score: overallScore,
      explanation: buildScoreExplanation(overallScore, categoryScores, evaluations),
    },
    categoryScores,
    matchedRequirements,
    partialMatches,
    missingRequirements,
    experienceGapAnalysis: input.assessment.experienceGapAnalysis,
    technicalSkillsGapAnalysis: input.assessment.technicalSkillsGapAnalysis,
    projectRelevanceAnalysis: input.assessment.projectRelevanceAnalysis,
    educationCertificationMatch: input.assessment.educationCertificationMatch,
    languageSoftSkillsAssessment: input.assessment.languageSoftSkillsAssessment,
    strengths: input.assessment.strengths,
    weaknesses: input.assessment.weaknesses,
    improvementRecommendations: input.assessment.improvementRecommendations,
    skillDevelopmentRoadmap: sortedRoadmap,
    applicationRecommendations: input.assessment.applicationRecommendations,
    evidenceMap: verifiedEvidenceMap,
    insufficientDataWarnings,
  });

  return {
    report,
    overallScore,
    confidenceLevel: insufficientDataWarnings.confidenceLevel,
    categoryScores,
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
