import {
  CompatibilityReportSchema,
  INSIGHTS_SCHEMA_VERSION,
  PortfolioAssessmentAiReportSchema,
  PortfolioInsightsDeterministicSchema,
  type InsightsCareerAiCrossSignals,
  type InsightsEvidenceSourceType,
  type InsightsRecentGrowthEvent,
  type InsightsSyncEvent,
  type InsightsSyncState,
  type InsightsTriggerSource,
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
import { isTransientQueueError } from '../../shared/queues/redis-connection.js';
import { getLlmProvider, type LlmProvider } from '../career-ai/llm/index.js';
import { computeDeterministicInsights } from './deterministic-analyzer.js';
import {
  buildPortfolioAssessmentPrompt,
  PORTFOLIO_INSIGHTS_PROMPT_VERSION,
} from './insights.prompt.js';
import {
  formatPublishedInsightsPrompt,
  prismaPublishedSnapshotPort,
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

/**
 * Strip fabricated UUID citations, clamp scores, and normalize paths from the LLM output.
 */
export function sanitizeAiReport(
  raw: PortfolioAssessmentAiReport,
  validSourceIds: Map<string, InsightsEvidenceSourceType>,
): PortfolioAssessmentAiReport {
  return PortfolioAssessmentAiReportSchema.parse({
    schemaVersion: INSIGHTS_SCHEMA_VERSION,
    aiReadinessScore: clampScore(raw.aiReadinessScore),
    recruiterPositioning: {
      inferredRole: raw.recruiterPositioning.inferredRole.trim(),
      perceivedSeniority: raw.recruiterPositioning.perceivedSeniority.trim(),
      confidence: raw.recruiterPositioning.confidence,
      coreDomains: Array.from(
        new Set(
          raw.recruiterPositioning.coreDomains
            .map((d) => d.trim())
            .filter((d) => d.length > 0),
        ),
      ).slice(0, 8),
      recruiterSummary30s: raw.recruiterPositioning.recruiterSummary30s.trim(),
      brandConsistencyScore: clampScore(raw.recruiterPositioning.brandConsistencyScore),
      brandConsistencyVerdict: raw.recruiterPositioning.brandConsistencyVerdict.trim(),
    },
    pillarAssessments: raw.pillarAssessments.slice(0, 5).map((item) => ({
      pillar: item.pillar,
      score: clampScore(item.score),
      headline: item.headline.trim(),
      summary: item.summary.trim(),
      evidenceIds: sanitizeEvidenceIds(item.evidenceIds, validSourceIds),
    })),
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
      score: clampScore(raw.journalThoughtLeadership.score),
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
      where: { ownerId },
      orderBy: [{ createdAt: 'desc' }],
      take: 10,
      select: {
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

  let scoreSum = 0;
  const gapCounts = new Map<string, { label: string; count: number }>();

  for (const row of analysisRows) {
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
      analyzedJdCount: analysisRows.length,
      averageJdScore:
        analysisRows.length > 0 ? Math.round(scoreSum / analysisRows.length) : null,
      topRecurringGaps,
    },
  };
}

function isAssessmentFresh(
  row: Pick<
    PortfolioAssessment,
    'publishedSnapshotHash' | 'schemaVersion' | 'promptVersion' | 'status'
  > | null,
  currentHash: string,
): boolean {
  if (!row || row.status !== 'READY') return false;
  return (
    row.publishedSnapshotHash === currentHash &&
    row.schemaVersion === INSIGHTS_SCHEMA_VERSION &&
    row.promptVersion === PORTFOLIO_INSIGHTS_PROMPT_VERSION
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
      schemaName: 'PortfolioAssessmentAiReport',
      schema: PortfolioAssessmentAiReportSchema,
      systemPrompt: prompt.systemPrompt,
      userPrompt: prompt.userPrompt,
      promptVersion: prompt.promptVersion,
      modelTier: 'primary',
      temperature: 0.2,
      maxOutputTokens: 3072,
    });

    const sanitizedReport = sanitizeAiReport(
      llmResult.data,
      snapshotResult.validSourceIds,
    );
    const blendedScore = Math.round(
      deterministic.completenessScore * 0.4 + sanitizedReport.aiReadinessScore * 0.6,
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
