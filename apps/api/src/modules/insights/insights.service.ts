import {
  CompatibilityReportSchema,
  INSIGHTS_BLENDING_WEIGHTS,
  INSIGHTS_PILLAR_WEIGHTS,
  INSIGHTS_SCHEMA_VERSION,
  INSIGHTS_SCORING_ENGINE_VERSION,
  InsightsPillarValues,
  InsightsSeniorityTierValues,
  LlmPortfolioAssessmentDraftSchema,
  PortfolioAssessmentAiReportSchema,
  PortfolioInsightsDeterministicSchema,
  type InsightsCappedPillar,
  type InsightsCareerAiCrossSignals,
  type InsightsEvidenceSourceType,
  type InsightsPillar,
  type InsightsRecentGrowthEvent,
  type InsightsSeniorityCalibration,
  type InsightsSeniorityTier,
  type InsightsSyncEvent,
  type InsightsSyncState,
  type InsightsTriggerSource,
  type LlmPortfolioAssessmentDraft,
  type PortfolioAssessmentAiReport,
  type PortfolioAssessmentDto,
  type PortfolioAssessmentHistoryPoint,
  type PortfolioInsightsDeterministic,
  type PortfolioInsightsOverviewResponse,
} from '@tara/contracts';
import type { PortfolioAssessment, Prisma } from '../../generated/prisma/client.js';
import { isLlmConfigured } from '../../shared/config/env.js';
import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/app-error.js';
import { logger } from '../../shared/logging/logger.js';
import { captureError } from '../../shared/observability/error-tracking.js';
import { isTransientQueueError } from '../../shared/queues/redis-connection.js';
import { getLlmProvider, type LlmProvider } from '../career-ai/llm/index.js';
import {
  computeDeterministicInsights,
  isInternshipRole,
} from './deterministic-analyzer.js';
import {
  buildPortfolioAssessmentPrompt,
  PORTFOLIO_INSIGHTS_PROMPT_VERSION,
} from './insights.prompt.js';
import {
  formatPublishedInsightsPrompt,
  prismaPublishedSnapshotPort,
  type PublishedPortfolioSnapshot,
  type PublishedSnapshotPort,
} from './published-snapshot.port.js';

const ALLOWED_ACTION_PATHS = new Set([
  '/admin',
  '/admin/skills',
  '/admin/experiences',
  '/admin/projects',
  '/admin/education',
  '/admin/certifications',
  '/admin/journal',
]);

function decimalToNumber(value: { toNumber(): number } | null | undefined): number | null {
  return value ? value.toNumber() : null;
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

const SENIORITY_RANK: Record<InsightsSeniorityTier, number> = {
  Intern: 0,
  Fresher: 1,
  Junior: 2,
  'Mid-Level': 3,
  Senior: 4,
  'Staff+': 5,
};

const ROLE_PREFIX_RANK: Record<string, number> = {
  intern: 0,
  fresher: 1,
  jr: 2,
  junior: 2,
  mid: 3,
  'mid-level': 3,
  'mid level': 3,
  sr: 4,
  senior: 4,
  lead: 4,
  principal: 5,
  staff: 5,
  'staff+': 5,
};

export function resolveSeniorityCeiling(
  snapshot: PublishedPortfolioSnapshot,
  deterministic: PortfolioInsightsDeterministic,
): { maxTier: InsightsSeniorityTier; reason: string | null } {
  const totalRoles = deterministic.experienceDepth.totalRoles;
  const internRoles =
    deterministic.experienceDepth.internRoles ??
    snapshot.experiences.filter((exp) => isInternshipRole(exp.role)).length;
  const nonInternRoles = Math.max(0, totalRoles - internRoles);
  const nonInternMonths =
    deterministic.experienceDepth.nonInternExperienceMonths ??
    deterministic.experienceDepth.totalExperienceMonths;

  if (totalRoles === 0) {
    if (
      deterministic.credentialsHealth.activeEducationCount > 0 &&
      deterministic.projectDepth.byContext.WORK === 0 &&
      deterministic.projectDepth.byContext.FREELANCE === 0
    ) {
      return {
        maxTier: 'Intern',
        reason: 'No published work experience while currently enrolled in education',
      };
    }
    return {
      maxTier: 'Fresher',
      reason: 'No published commercial work experience',
    };
  }

  if (nonInternRoles === 0) {
    return {
      maxTier: 'Fresher',
      reason: 'Internship-only work experience with no full-time commercial tenure yet',
    };
  }

  if (nonInternMonths < 6) {
    return {
      maxTier: 'Fresher',
      reason: 'Less than 6 months of non-intern work experience',
    };
  }

  if (nonInternMonths < 24) {
    return {
      maxTier: 'Junior',
      reason: 'Less than 24 months of non-intern work experience',
    };
  }

  if (nonInternMonths < 48) {
    return {
      maxTier: 'Mid-Level',
      reason: 'Less than 48 months of non-intern work experience',
    };
  }

  if (nonInternMonths < 84) {
    return {
      maxTier: 'Senior',
      reason: 'Less than 84 months of non-intern work experience',
    };
  }

  return { maxTier: 'Staff+', reason: null };
}

function calibratePerceivedSeniority(
  rawSeniority: string,
  snapshot: PublishedPortfolioSnapshot,
  deterministic: PortfolioInsightsDeterministic,
): {
  finalSeniority: InsightsSeniorityTier;
  calibration: InsightsSeniorityCalibration;
} {
  const trimmedRaw = rawSeniority.trim() || 'Fresher';
  const ceiling = resolveSeniorityCeiling(snapshot, deterministic);
  const matchedTier =
    InsightsSeniorityTierValues.find(
      (tier) => tier.toLowerCase() === trimmedRaw.toLowerCase(),
    ) ?? ceiling.maxTier;

  const wasCapped = SENIORITY_RANK[matchedTier] > SENIORITY_RANK[ceiling.maxTier];
  const finalSeniority = wasCapped ? ceiling.maxTier : matchedTier;

  return {
    finalSeniority,
    calibration: {
      rawSeniority: trimmedRaw,
      finalSeniority,
      wasCapped,
      reason: wasCapped ? ceiling.reason : null,
    },
  };
}

function sanitizeInferredRoleForSeniority(
  inferredRole: string,
  finalSeniority: InsightsSeniorityTier,
): string {
  const targetRank = SENIORITY_RANK[finalSeniority];
  let current = inferredRole.trim();

  for (let i = 0; i < 2; i += 1) {
    const match =
      /^(staff\+?|principal|lead|senior|sr\.?|mid[\s-]?level|mid|junior|jr\.?|fresher|intern)(?:\s*[/\-–—:]\s*|\s+)(.+)$/i.exec(
        current,
      );
    if (!match?.[1] || !match[2]) break;

    const normalizedPrefix = match[1].toLowerCase().replace(/\.$/, '').replace(/\s+/g, ' ');
    const prefixRank = ROLE_PREFIX_RANK[normalizedPrefix];
    const remainder = match[2].trim();
    if (prefixRank === undefined || prefixRank <= targetRank || remainder.length === 0) {
      break;
    }
    current = remainder;
  }

  return current;
}

function sanitizeEvidenceIds(
  rawIds: string[],
  validSourceIds: Map<string, InsightsEvidenceSourceType>,
): string[] {
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const id of rawIds) {
    const trimmed = id.trim();
    if (!trimmed || seen.has(trimmed) || !validSourceIds.has(trimmed)) {
      continue;
    }
    seen.add(trimmed);
    valid.push(trimmed);
  }
  return valid;
}

function sanitizeActionPath(rawPath: string): string {
  const trimmed = rawPath.trim();
  if (ALLOWED_ACTION_PATHS.has(trimmed)) {
    return trimmed;
  }
  return '/admin';
}

function resolvePillarGroundingAndCap(
  pillar: InsightsPillar,
  snapshot: PublishedPortfolioSnapshot,
  deterministic: PortfolioInsightsDeterministic,
  validEvidenceCount: number,
): {
  hasPublishedData: boolean;
  isUngrounded: boolean;
  cap: { max: number; reason: string } | null;
} {
  const activeCerts =
    deterministic.credentialsHealth.validCerts +
    deterministic.credentialsHealth.expiringSoonCerts;

  const hasPublishedData = (() => {
    switch (pillar) {
      case 'SKILLS':
        return snapshot.skills.length > 0;
      case 'EXPERIENCE':
        return snapshot.experiences.length > 0;
      case 'PROJECTS':
        return snapshot.projects.length > 0;
      case 'CREDENTIALS':
        return snapshot.education.length > 0 || activeCerts > 0;
      case 'JOURNAL':
        return snapshot.journalProfile !== null || snapshot.journalPosts.length > 0;
    }
  })();

  const isUngrounded = hasPublishedData && validEvidenceCount === 0;
  const candidates: Array<{ max: number; reason: string }> = [];

  switch (pillar) {
    case 'SKILLS':
      if (snapshot.skills.length === 0) {
        candidates.push({ max: 10, reason: 'No published skills' });
      } else if (deterministic.skillMatrix.provenSkills.length === 0) {
        candidates.push({
          max: 55,
          reason: 'No skills backed by published work or projects',
        });
      }
      break;
    case 'EXPERIENCE':
      if (snapshot.experiences.length === 0) {
        candidates.push({ max: 15, reason: 'No published work experiences' });
      }
      break;
    case 'PROJECTS':
      if (snapshot.projects.length === 0) {
        candidates.push({ max: 10, reason: 'No published projects' });
      } else if (
        deterministic.projectDepth.withLiveUrl === 0 &&
        deterministic.projectDepth.withRepoUrl === 0 &&
        deterministic.projectDepth.withVideo === 0
      ) {
        candidates.push({
          max: 70,
          reason: 'No verifiable live, repository, or video proof links',
        });
      }
      break;
    case 'CREDENTIALS':
      if (snapshot.education.length === 0 && activeCerts === 0) {
        candidates.push({
          max: 15,
          reason: 'No published education or active certifications',
        });
      }
      break;
    case 'JOURNAL':
      if (!snapshot.journalProfile && snapshot.journalPosts.length === 0) {
        candidates.push({ max: 15, reason: 'No published journal profile or posts' });
      } else if (snapshot.journalPosts.length === 0) {
        candidates.push({
          max: 45,
          reason: 'Journal profile published without any posts',
        });
      } else if ((deterministic.journalMetrics.articleCount ?? 0) === 0) {
        candidates.push({
          max: 70,
          reason: 'Only principle posts published; no technical articles yet',
        });
      }
      break;
  }

  if (isUngrounded) {
    candidates.push({
      max: 75,
      reason: 'No valid entity citations provided for pillar',
    });
  }

  candidates.sort((a, b) => a.max - b.max);
  return {
    hasPublishedData,
    isUngrounded,
    cap: candidates[0] ?? null,
  };
}

/**
 * Enforce canonical 5 pillars, strip fabricated UUIDs, apply deterministic anti-inflation
 * caps, synchronize Journal scores, and compute aiReadinessScore deterministically.
 */
export function buildGroundedInsightsReport(
  raw: LlmPortfolioAssessmentDraft,
  snapshot: PublishedPortfolioSnapshot,
  deterministic: PortfolioInsightsDeterministic,
  validSourceIds: Map<string, InsightsEvidenceSourceType>,
): PortfolioAssessmentAiReport {
  const rawByPillar = new Map<
    InsightsPillar,
    LlmPortfolioAssessmentDraft['pillarAssessments'][number]
  >();
  for (const item of raw.pillarAssessments) {
    if (!rawByPillar.has(item.pillar)) {
      rawByPillar.set(item.pillar, item);
    }
  }

  const cappedPillars: InsightsCappedPillar[] = [];
  const missingPillarsFilled: InsightsPillar[] = [];
  const ungroundedPillars: InsightsPillar[] = [];

  const canonicalPillars = InsightsPillarValues.map((pillar) => {
    const rawItem = rawByPillar.get(pillar);
    if (!rawItem) {
      missingPillarsFilled.push(pillar);
      return {
        pillar,
        score: 0,
        headline: 'Not evaluated',
        summary: 'Insufficient published data or omitted by evaluator.',
        evidenceIds: [] as string[],
      };
    }

    const evidenceIds = sanitizeEvidenceIds(rawItem.evidenceIds, validSourceIds);
    const rawScore = clampScore(rawItem.score);
    const { isUngrounded, cap } = resolvePillarGroundingAndCap(
      pillar,
      snapshot,
      deterministic,
      evidenceIds.length,
    );

    if (isUngrounded) {
      ungroundedPillars.push(pillar);
    }

    let finalScore = rawScore;
    if (cap && rawScore > cap.max) {
      finalScore = cap.max;
      cappedPillars.push({
        pillar,
        rawScore,
        cappedScore: finalScore,
        reason: cap.reason,
      });
    }

    return {
      pillar,
      score: finalScore,
      headline: rawItem.headline.trim(),
      summary: rawItem.summary.trim(),
      evidenceIds,
    };
  });

  const aiReadinessScore = clampScore(
    canonicalPillars.reduce(
      (sum, item) => sum + item.score * INSIGHTS_PILLAR_WEIGHTS[item.pillar],
      0,
    ),
  );
  const journalPillar = canonicalPillars.find((p) => p.pillar === 'JOURNAL')!;
  const rawBrandScore = clampScore(raw.recruiterPositioning.brandConsistencyScore);
  const brandConsistencyScore = snapshot.profile
    ? rawBrandScore
    : Math.min(40, rawBrandScore);

  const { finalSeniority, calibration: seniorityCalibration } =
    calibratePerceivedSeniority(
      raw.recruiterPositioning.perceivedSeniority,
      snapshot,
      deterministic,
    );
  const sanitizedInferredRole = sanitizeInferredRoleForSeniority(
    raw.recruiterPositioning.inferredRole,
    finalSeniority,
  );

  return PortfolioAssessmentAiReportSchema.parse({
    schemaVersion: INSIGHTS_SCHEMA_VERSION,
    aiReadinessScore,
    recruiterPositioning: {
      inferredRole: sanitizedInferredRole,
      perceivedSeniority: finalSeniority,
      confidence: raw.recruiterPositioning.confidence,
      coreDomains: Array.from(
        new Set(
          raw.recruiterPositioning.coreDomains
            .map((d) => d.trim())
            .filter((d) => d.length > 0),
        ),
      ).slice(0, 8),
      recruiterSummary30s: raw.recruiterPositioning.recruiterSummary30s.trim(),
      brandConsistencyScore,
      brandConsistencyVerdict: raw.recruiterPositioning.brandConsistencyVerdict.trim(),
    },
    pillarAssessments: canonicalPillars,
    strengths: raw.strengths.slice(0, 6).map((item) => ({
      title: item.title.trim(),
      detail: item.detail.trim(),
      evidenceIds: sanitizeEvidenceIds(item.evidenceIds, validSourceIds),
    })),
    weaknessesAndGaps: raw.weaknessesAndGaps.slice(0, 6).map((item) => ({
      title: item.title.trim(),
      severity: item.severity,
      detail: item.detail.trim(),
      evidenceIds: sanitizeEvidenceIds(item.evidenceIds, validSourceIds),
    })),
    journalThoughtLeadership: {
      score: journalPillar.score,
      summary: raw.journalThoughtLeadership.summary.trim(),
      alignmentWithPortfolio: raw.journalThoughtLeadership.alignmentWithPortfolio.trim(),
      suggestedTopics: Array.from(
        new Set(
          raw.journalThoughtLeadership.suggestedTopics
            .map((t) => t.trim())
            .filter((t) => t.length > 0),
        ),
      ).slice(0, 5),
    },
    priorityActionPlan: raw.priorityActionPlan.slice(0, 6).map((item) => ({
      priority: item.priority,
      category: item.category,
      title: item.title.trim(),
      rationale: item.rationale.trim(),
      expectedImpact: item.expectedImpact.trim(),
      targetPath: sanitizeActionPath(item.targetPath),
    })),
    scoringMeta: {
      scoringEngineVersion: INSIGHTS_SCORING_ENGINE_VERSION,
      pillarWeights: { ...INSIGHTS_PILLAR_WEIGHTS },
      blendingWeights: { ...INSIGHTS_BLENDING_WEIGHTS },
      cappedPillars,
      missingPillarsFilled,
      ungroundedPillars,
      seniorityCalibration,
    },
  });
}

function mapAssessmentDto(row: PortfolioAssessment): PortfolioAssessmentDto {
  const triggerSource: InsightsTriggerSource =
    row.triggerSource === 'AUTO_PUBLISH' ? 'AUTO_PUBLISH' : 'MANUAL';

  const parsedDet = PortfolioInsightsDeterministicSchema.safeParse(
    row.deterministicMetricsJson,
  );
  const parsedAi = row.aiReportJson
    ? PortfolioAssessmentAiReportSchema.safeParse(row.aiReportJson)
    : null;

  return {
    id: row.id,
    publishedSnapshotHash: row.publishedSnapshotHash,
    schemaVersion: row.schemaVersion,
    promptVersion: row.promptVersion,
    status: row.status,
    triggerSource,
    overallScore: row.overallScore,
    completenessScore: row.completenessScore,
    aiReadinessScore: row.aiReadinessScore,
    deterministicMetrics: parsedDet.success
      ? parsedDet.data
      : (row.deterministicMetricsJson as PortfolioInsightsDeterministic),
    aiReport: parsedAi && parsedAi.success ? parsedAi.data : null,
    errorCode: row.errorCode,
    errorMessage: row.errorMessage,
    provider: row.provider,
    model: row.model,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    latencyMs: row.latencyMs,
    estimatedCostUsd: decimalToNumber(row.estimatedCostUsd),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

type PortfolioAssessmentHistoryRow = Omit<PortfolioAssessment, 'aiReportJson'>;

function mapHistoryPoint(row: PortfolioAssessmentHistoryRow): PortfolioAssessmentHistoryPoint {
  const triggerSource: InsightsTriggerSource =
    row.triggerSource === 'AUTO_PUBLISH' ? 'AUTO_PUBLISH' : 'MANUAL';
  const det = row.deterministicMetricsJson as Partial<PortfolioInsightsDeterministic>;

  return {
    id: row.id,
    status: row.status,
    triggerSource,
    overallScore: row.overallScore,
    completenessScore: row.completenessScore,
    aiReadinessScore: row.aiReadinessScore,
    publishedSnapshotHash: row.publishedSnapshotHash,
    inventory: det.inventory ?? {
      hasProfile: false,
      skills: 0,
      coreStack: 0,
      experiences: 0,
      projects: 0,
      education: 0,
      certifications: 0,
      hasJournalProfile: false,
      journalPosts: 0,
    },
    createdAt: row.createdAt.toISOString(),
  };
}

async function fetchExtrasForDeterministic(
  ownerId: string,
): Promise<{
  recentRevisions: InsightsRecentGrowthEvent[];
  careerAiCrossSignals: InsightsCareerAiCrossSignals;
}> {
  const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
  const [revisionRows, analysisRows] = await Promise.all([
    prisma.portfolioRevision.findMany({
      where: {
        ownerId,
        action: { in: ['PUBLISHED', 'PROFICIENCY_CHANGED', 'CREATED'] },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 8,
      select: {
        id: true,
        entityType: true,
        action: true,
        summary: true,
        createdAt: true,
      },
    }),
    prisma.compatibilityAnalysis.findMany({
      where: {
        ownerId,
        createdAt: { gte: ninetyDaysAgo },
      },
      orderBy: [{ createdAt: 'desc' }],
      take: 25,
      select: {
        jobDescriptionId: true,
        overallScore: true,
        reportJson: true,
      },
    }),
  ]);

  const recentRevisions: InsightsRecentGrowthEvent[] = revisionRows.map((row) => ({
    id: row.id,
    entityType: row.entityType,
    action: row.action,
    summary: row.summary,
    createdAt: row.createdAt.toISOString(),
  }));

  // Keep only the latest analysis per JobDescription (max 10 distinct JDs) so
  // repeated re-runs on the same JD do not distort recurring gap counts.
  const distinctAnalyses: typeof analysisRows = [];
  const seenJdIds = new Set<string>();
  for (const row of analysisRows) {
    if (seenJdIds.has(row.jobDescriptionId)) continue;
    seenJdIds.add(row.jobDescriptionId);
    distinctAnalyses.push(row);
    if (distinctAnalyses.length >= 10) break;
  }

  let scoreSum = 0;
  const gapCounts = new Map<string, { label: string; count: number }>();

  for (const row of distinctAnalyses) {
    scoreSum += row.overallScore;
    const parsedReport = CompatibilityReportSchema.safeParse(row.reportJson);
    if (!parsedReport.success) continue;

    const seenInAnalysis = new Set<string>();
    for (const missing of parsedReport.data.missingRequirements) {
      const label = missing.statement.trim();
      const key = label.toLowerCase();
      if (!label || seenInAnalysis.has(key)) continue;
      seenInAnalysis.add(key);

      const existing = gapCounts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        gapCounts.set(key, { label, count: 1 });
      }
    }
  }

  const topRecurringGaps = Array.from(gapCounts.values())
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 6);

  return {
    recentRevisions,
    careerAiCrossSignals: {
      analyzedJdCount: distinctAnalyses.length,
      averageJdScore:
        distinctAnalyses.length > 0
          ? Math.round(scoreSum / distinctAnalyses.length)
          : null,
      topRecurringGaps,
    },
  };
}

function isAssessmentFresh(
  row: Pick<
    PortfolioAssessment,
    | 'publishedSnapshotHash'
    | 'schemaVersion'
    | 'promptVersion'
    | 'status'
    | 'deterministicMetricsJson'
  > | null,
  currentHash: string,
): boolean {
  if (!row || row.status !== 'READY') return false;
  const det = row.deterministicMetricsJson as Partial<PortfolioInsightsDeterministic>;
  return (
    row.publishedSnapshotHash === currentHash &&
    row.schemaVersion === INSIGHTS_SCHEMA_VERSION &&
    row.promptVersion === PORTFOLIO_INSIGHTS_PROMPT_VERSION &&
    det?.scoringEngineVersion === INSIGHTS_SCORING_ENGINE_VERSION
  );
}

function serializeAssessmentError(err: unknown): { code: string; message: string } {
  if (err instanceof AppError) {
    return { code: err.code, message: err.message };
  }
  return {
    code: 'ASSESSMENT_FAILED',
    message: 'Unable to complete AI portfolio evaluation.',
  };
}

export interface RunPortfolioAssessmentOptions {
  triggerSource: InsightsTriggerSource;
  force?: boolean;
  /** Rethrow upstream 429/503/504 errors so durable queues (BullMQ) can retry with backoff. */
  rethrowTransientError?: boolean;
  provider?: LlmProvider;
  snapshotPort?: PublishedSnapshotPort;
  onSyncEvent?: (event: InsightsSyncEvent) => void;
}

/**
 * Execute a full published-only Deterministic + AI Portfolio Assessment,
 * keeping LLM calls strictly outside Prisma transactions and persisting versioned history.
 */
export async function runPortfolioAssessment(
  ownerId: string,
  options: RunPortfolioAssessmentOptions,
): Promise<PortfolioAssessmentDto | null> {
  const snapshotPort = options.snapshotPort ?? prismaPublishedSnapshotPort;
  const [snapshotResult, extras, latestReady] = await Promise.all([
    snapshotPort.getPublishedSnapshot(ownerId),
    fetchExtrasForDeterministic(ownerId),
    prisma.portfolioAssessment.findFirst({
      where: { ownerId, status: 'READY' },
      orderBy: [{ createdAt: 'desc' }],
    }),
  ]);

  if (snapshotResult.isEmpty) {
    if (options.triggerSource === 'MANUAL') {
      throw AppError.badRequest(
        'PORTFOLIO_PUBLISHED_EMPTY',
        'Publish your Profile or at least one Portfolio or Journal item before running an AI evaluation.',
      );
    }
    return null;
  }

  if (
    !options.force &&
    latestReady &&
    isAssessmentFresh(latestReady, snapshotResult.publishedSnapshotHash)
  ) {
    return mapAssessmentDto(latestReady);
  }

  const deterministic = computeDeterministicInsights(
    snapshotResult.snapshot,
    snapshotResult.publishedSnapshotHash,
    extras,
  );

  const runningRow = await prisma.portfolioAssessment.create({
    data: {
      ownerId,
      publishedSnapshotHash: snapshotResult.publishedSnapshotHash,
      schemaVersion: INSIGHTS_SCHEMA_VERSION,
      promptVersion: PORTFOLIO_INSIGHTS_PROMPT_VERSION,
      status: 'RUNNING',
      triggerSource: options.triggerSource,
      overallScore: deterministic.completenessScore,
      completenessScore: deterministic.completenessScore,
      aiReadinessScore: null,
      deterministicMetricsJson: JSON.parse(
        JSON.stringify(deterministic),
      ) as Prisma.InputJsonValue,
    },
  });

  options.onSyncEvent?.({
    syncState: 'RUNNING',
    assessmentId: runningRow.id,
    publishedSnapshotHash: snapshotResult.publishedSnapshotHash,
    message: 'Running AI portfolio & journal evaluation...',
    timestamp: new Date().toISOString(),
  });

  try {
    const provider = options.provider ?? getLlmProvider();
    const compactContext = formatPublishedInsightsPrompt(
      snapshotResult.snapshot,
      deterministic,
    );
    const prompt = buildPortfolioAssessmentPrompt(compactContext);

    const llmResult = await provider.generateStructured({
      task: 'PORTFOLIO_INSIGHTS',
      schemaName: 'LlmPortfolioAssessmentDraft',
      schema: LlmPortfolioAssessmentDraftSchema,
      systemPrompt: prompt.systemPrompt,
      userPrompt: prompt.userPrompt,
      promptVersion: prompt.promptVersion,
      modelTier: 'primary',
      temperature: 0.2,
      maxOutputTokens: 3072,
    });

    const sanitizedReport = buildGroundedInsightsReport(
      llmResult.data,
      snapshotResult.snapshot,
      deterministic,
      snapshotResult.validSourceIds,
    );
    const blendedScore = clampScore(
      deterministic.completenessScore * INSIGHTS_BLENDING_WEIGHTS.deterministic +
        sanitizedReport.aiReadinessScore * INSIGHTS_BLENDING_WEIGHTS.aiReadiness,
    );

    const saved = await prisma.portfolioAssessment.update({
      where: { id: runningRow.id },
      data: {
        status: 'READY',
        overallScore: clampScore(blendedScore),
        aiReadinessScore: sanitizedReport.aiReadinessScore,
        aiReportJson: JSON.parse(
          JSON.stringify(sanitizedReport),
        ) as Prisma.InputJsonValue,
        provider: llmResult.usage.provider,
        model: llmResult.usage.model,
        promptVersion: llmResult.usage.promptVersion,
        inputTokens: llmResult.usage.inputTokens,
        outputTokens: llmResult.usage.outputTokens,
        latencyMs: llmResult.usage.latencyMs,
        estimatedCostUsd: llmResult.usage.estimatedCostUsd,
      },
    });

    options.onSyncEvent?.({
      syncState: 'UP_TO_DATE',
      assessmentId: saved.id,
      publishedSnapshotHash: snapshotResult.publishedSnapshotHash,
      message: 'Portfolio insights evaluation updated.',
      timestamp: new Date().toISOString(),
    });

    return mapAssessmentDto(saved);
  } catch (err) {
    const serialized = serializeAssessmentError(err);
    await prisma.portfolioAssessment.update({
      where: { id: runningRow.id },
      data: {
        status: 'FAILED',
        errorCode: serialized.code,
        errorMessage: serialized.message,
      },
    });

    options.onSyncEvent?.({
      syncState: 'FAILED',
      assessmentId: runningRow.id,
      publishedSnapshotHash: snapshotResult.publishedSnapshotHash,
      message: serialized.message,
      timestamp: new Date().toISOString(),
    });

    if (options.triggerSource === 'MANUAL') {
      throw err;
    }

    if (options.rethrowTransientError && isTransientQueueError(err)) {
      logger.warn(
        { err, ownerId, assessmentId: runningRow.id },
        'Transient PortfolioAssessment failure; rethrowing for queue retry',
      );
      throw err;
    }

    logger.warn(
      { err, ownerId, assessmentId: runningRow.id },
      'Background PortfolioAssessment evaluation failed',
    );
    captureError(err, { source: 'background', task: 'portfolio-assessment' });
    return null;
  }
}

export interface SchedulerRuntimeState {
  isQueued(ownerId: string): boolean;
  isRunning(ownerId: string): boolean;
}

export async function getInsightsOverview(
  ownerId: string,
  schedulerState: SchedulerRuntimeState,
  options?: { snapshotPort?: PublishedSnapshotPort },
): Promise<PortfolioInsightsOverviewResponse> {
  const snapshotPort = options?.snapshotPort ?? prismaPublishedSnapshotPort;
  const [snapshotResult, extras, latestReadyRow, latestAttemptRow, historyRows] =
    await Promise.all([
      snapshotPort.getPublishedSnapshot(ownerId),
      fetchExtrasForDeterministic(ownerId),
      prisma.portfolioAssessment.findFirst({
        where: { ownerId, status: 'READY' },
        orderBy: [{ createdAt: 'desc' }],
      }),
      prisma.portfolioAssessment.findFirst({
        where: { ownerId },
        orderBy: [{ createdAt: 'desc' }],
      }),
      prisma.portfolioAssessment.findMany({
        where: { ownerId, status: 'READY' },
        orderBy: [{ createdAt: 'desc' }],
        take: 20,
        omit: { aiReportJson: true },
      }),
    ]);

  const deterministic = computeDeterministicInsights(
    snapshotResult.snapshot,
    snapshotResult.publishedSnapshotHash,
    extras,
  );

  let syncState: InsightsSyncState;
  if (snapshotResult.isEmpty) {
    syncState = 'EMPTY';
  } else if (schedulerState.isRunning(ownerId) || latestAttemptRow?.status === 'RUNNING') {
    syncState = 'RUNNING';
  } else if (schedulerState.isQueued(ownerId)) {
    syncState = 'QUEUED';
  } else if (isAssessmentFresh(latestReadyRow, snapshotResult.publishedSnapshotHash)) {
    syncState = 'UP_TO_DATE';
  } else if (
    latestAttemptRow?.status === 'FAILED' &&
    latestAttemptRow.publishedSnapshotHash === snapshotResult.publishedSnapshotHash
  ) {
    syncState = 'FAILED';
  } else {
    syncState = 'OUTDATED';
  }

  return {
    syncState,
    isLlmConfigured: isLlmConfigured(),
    currentSnapshotHash: snapshotResult.publishedSnapshotHash,
    deterministic,
    latestReadyAssessment: latestReadyRow ? mapAssessmentDto(latestReadyRow) : null,
    latestAttempt: latestAttemptRow ? mapAssessmentDto(latestAttemptRow) : null,
    history: historyRows.map(mapHistoryPoint),
    evidenceLookup: snapshotResult.evidenceLookup,
  };
}

export async function listInsightsHistory(
  ownerId: string,
  limit = 20,
): Promise<PortfolioAssessmentHistoryPoint[]> {
  const rows = await prisma.portfolioAssessment.findMany({
    where: { ownerId, status: 'READY' },
    orderBy: [{ createdAt: 'desc' }],
    take: limit,
    omit: { aiReportJson: true },
  });
  return rows.map(mapHistoryPoint);
}

export async function getAssessmentById(
  ownerId: string,
  assessmentId: string,
): Promise<PortfolioAssessmentDto> {
  const row = await prisma.portfolioAssessment.findFirst({
    where: { id: assessmentId, ownerId },
  });

  if (!row) {
    throw AppError.notFound(
      'PORTFOLIO_ASSESSMENT_NOT_FOUND',
      'Portfolio assessment not found.',
    );
  }

  return mapAssessmentDto(row);
}
