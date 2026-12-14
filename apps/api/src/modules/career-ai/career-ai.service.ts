import {
  CAREER_AI_SCHEMA_VERSION,
  type AnalyzeProgressEvent,
  type CompatibilityAnalysisDto,
  type CompatibilityAnalysisSummaryDto,
  type CreatePasteJdBody,
  type EmploymentType,
  type FetchUrlJdBody,
  type JdListQuery,
  type JobDescriptionDto,
  type UpdateJdBody,
} from '@tara/contracts';
import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/app-error.js';
import {
  buildDeterministicCompatibilityReport,
  computeStructuredJdHash,
  evaluateCompatibilityWithLlm,
  SCORING_ENGINE_VERSION,
  isCachedStructuredJdValid,
  prismaProfileSnapshotPort,
  formatCompactProfileContext,
  sanitizeStructuredJd,
  structureJdText,
  type ProfileSnapshot,
  type ProfileSnapshotPort,
} from './analysis/index.js';
import {
  toCompatibilityAnalysisDto,
  toCompatibilityAnalysisSummaryDto,
  toJobDescriptionDto,
} from './career-ai.mappers.js';
import {
  assertValidNormalizedJd,
  checkJdQuality,
  computeContentHash,
  extractTextFromJobUrl,
  extractTextFromPdfBuffer,
  normalizeJdText,
} from './ingestion/index.js';
import {
  CAREER_AI_PROMPT_VERSION,
  COMPATIBILITY_ANALYSIS_PROMPT_VERSION,
  type LlmProvider,
} from './llm/index.js';

export interface JdMetadataInput {
  title?: string;
  company?: string;
  location?: string;
  employmentType?: EmploymentType;
}

export interface JdDetailResult {
  jd: JobDescriptionDto;
  latestAnalysis: CompatibilityAnalysisSummaryDto | null;
  cvVersionsCount: number;
}

export async function createPasteJd(
  ownerId: string,
  body: CreatePasteJdBody,
): Promise<JobDescriptionDto> {
  const normalizedText = normalizeJdText(body.rawText);
  assertValidNormalizedJd(normalizedText);

  const contentHash = computeContentHash(normalizedText);
  const quality = checkJdQuality(normalizedText, 'PASTE');

  const created = await prisma.jobDescription.create({
    data: {
      ownerId,
      title: body.title ?? null,
      company: body.company ?? null,
      location: body.location ?? null,
      employmentType: body.employmentType ?? null,
      sourceType: 'PASTE',
      sourceUrl: body.sourceUrl ?? null,
      rawExtractedText: body.rawText,
      normalizedText,
      contentHash,
      processingStatus: quality.recommendedStatus,
      extractionMetaJson: {
        warnings: quality.warnings,
        charCount: quality.charCount,
        wordCount: quality.wordCount,
        garbledRatio: quality.garbledRatio,
      },
    },
  });

  return toJobDescriptionDto(created);
}

export async function createPdfJd(
  ownerId: string,
  file: Express.Multer.File | undefined,
  metadata: JdMetadataInput,
): Promise<JobDescriptionDto> {
  if (!file) {
    throw AppError.badRequest('VALIDATION_ERROR', 'A PDF file is required.');
  }

  const { rawText, pageCount } = await extractTextFromPdfBuffer(file.buffer);
  const normalizedText = normalizeJdText(rawText);
  assertValidNormalizedJd(normalizedText);

  const contentHash = computeContentHash(normalizedText);
  const quality = checkJdQuality(normalizedText, 'PDF');

  const created = await prisma.jobDescription.create({
    data: {
      ownerId,
      title: metadata.title ?? null,
      company: metadata.company ?? null,
      location: metadata.location ?? null,
      employmentType: metadata.employmentType ?? null,
      sourceType: 'PDF',
      rawExtractedText: rawText,
      normalizedText,
      contentHash,
      processingStatus: quality.recommendedStatus,
      extractionMetaJson: {
        warnings: quality.warnings,
        charCount: quality.charCount,
        wordCount: quality.wordCount,
        garbledRatio: quality.garbledRatio,
        pageCount,
        originalFileName: file.originalname,
      },
    },
  });

  return toJobDescriptionDto(created);
}

export async function createUrlJd(
  ownerId: string,
  body: FetchUrlJdBody,
): Promise<JobDescriptionDto> {
  const { rawText, pageTitle, finalUrl, redirectCount } =
    await extractTextFromJobUrl(body.url);
  const normalizedText = normalizeJdText(rawText);
  assertValidNormalizedJd(normalizedText);

  const contentHash = computeContentHash(normalizedText);
  const quality = checkJdQuality(normalizedText, 'URL');

  const resolvedTitle = body.title ?? pageTitle?.slice(0, 200) ?? null;

  const created = await prisma.jobDescription.create({
    data: {
      ownerId,
      title: resolvedTitle,
      company: body.company ?? null,
      location: body.location ?? null,
      employmentType: body.employmentType ?? null,
      sourceType: 'URL',
      sourceUrl: finalUrl,
      rawExtractedText: rawText,
      normalizedText,
      contentHash,
      processingStatus: quality.recommendedStatus,
      extractionMetaJson: {
        warnings: quality.warnings,
        charCount: quality.charCount,
        wordCount: quality.wordCount,
        garbledRatio: quality.garbledRatio,
        redirectCount,
        fetchedTitle: pageTitle,
      },
    },
  });

  return toJobDescriptionDto(created);
}

export async function listJds(
  ownerId: string,
  query: JdListQuery,
): Promise<{
  items: JobDescriptionDto[];
  meta: { total: number; page: number; limit: number };
}> {
  const where: Prisma.JobDescriptionWhereInput = {
    ownerId,
    ...(query.status ? { processingStatus: query.status } : {}),
  };
  const skip = (query.page - 1) * query.limit;

  const [rows, total] = await Promise.all([
    prisma.jobDescription.findMany({
      where,
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
      skip,
      take: query.limit,
    }),
    prisma.jobDescription.count({ where }),
  ]);

  return {
    items: rows.map(toJobDescriptionDto),
    meta: { total, page: query.page, limit: query.limit },
  };
}

export async function getJdDetail(
  ownerId: string,
  id: string,
): Promise<JdDetailResult> {
  const jd = await prisma.jobDescription.findFirst({
    where: { id, ownerId },
  });
  if (!jd) {
    throw AppError.notFound('JD_NOT_FOUND', 'Job description not found.');
  }

  const [latestAnalysisRow, cvVersionsCount, currentSnapshot] = await Promise.all([
    prisma.compatibilityAnalysis.findFirst({
      where: { ownerId, jobDescriptionId: jd.id },
      orderBy: { createdAt: 'desc' },
      omit: {
        categoryScoresJson: true,
        reportJson: true,
        profileSnapshotJson: true,
      },
    }),
    prisma.tailoredCvVersion.count({
      where: { ownerId, jobDescriptionId: jd.id },
    }),
    prismaProfileSnapshotPort.getSnapshot(ownerId),
  ]);

  return {
    jd: toJobDescriptionDto(jd),
    latestAnalysis: latestAnalysisRow
      ? toCompatibilityAnalysisSummaryDto(latestAnalysisRow, {
          isProfileStale: latestAnalysisRow.profileSnapshotHash !== currentSnapshot.snapshotHash,
        })
      : null,
    cvVersionsCount,
  };
}

function emptyToNull(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export async function updateJd(
  ownerId: string,
  id: string,
  body: UpdateJdBody,
): Promise<JobDescriptionDto> {
  const existing = await prisma.jobDescription.findFirst({
    where: { id, ownerId },
  });
  if (!existing) {
    throw AppError.notFound('JD_NOT_FOUND', 'Job description not found.');
  }

  const data: Prisma.JobDescriptionUpdateInput = {
    ...(body.title !== undefined ? { title: emptyToNull(body.title) } : {}),
    ...(body.company !== undefined ? { company: emptyToNull(body.company) } : {}),
    ...(body.location !== undefined ? { location: emptyToNull(body.location) } : {}),
    ...(body.employmentType !== undefined
      ? { employmentType: body.employmentType }
      : {}),
  };

  if (body.normalizedText !== undefined) {
    const normalizedText = normalizeJdText(body.normalizedText);
    assertValidNormalizedJd(normalizedText);
    const contentHash = computeContentHash(normalizedText);

    data.normalizedText = normalizedText;
    data.contentHash = contentHash;

    if (contentHash !== existing.contentHash) {
      data.structuredRequirementsJson = Prisma.DbNull;
      data.requirementsSchemaVersion = null;
      data.structuringProvider = null;
      data.structuringModel = null;
      data.structuringPromptVersion = null;
      data.structuringInputTokens = null;
      data.structuringOutputTokens = null;
      data.structuringLatencyMs = null;
      data.structuringCostUsd = null;
    }

    const quality = checkJdQuality(normalizedText, existing.sourceType);
    const prevMeta =
      (existing.extractionMetaJson as Record<string, unknown> | null) ?? {};
    data.extractionMetaJson = {
      ...prevMeta,
      warnings: quality.warnings,
      charCount: quality.charCount,
      wordCount: quality.wordCount,
      garbledRatio: quality.garbledRatio,
    };
  }

  if (body.confirmReady === true) {
    data.processingStatus = 'READY';
  }

  const updated = await prisma.jobDescription.update({
    where: { id: existing.id },
    data,
  });

  if (body.confirmReady === true && !isCachedStructuredJdValid(updated)) {
    return structureJobDescription(ownerId, updated.id, { forceRestructure: false });
  }

  return toJobDescriptionDto(updated);
}

/**
 * Populate or reuse cached structured JD requirements (`REQ-01..NN`) keyed by
 * `contentHash`. Executes all LLM calls outside any Prisma transaction.
 */
export async function structureJobDescription(
  ownerId: string,
  id: string,
  options?: { forceRestructure?: boolean; provider?: LlmProvider },
): Promise<JobDescriptionDto> {
  const existing = await prisma.jobDescription.findFirst({
    where: { id, ownerId },
  });
  if (!existing) {
    throw AppError.notFound('JD_NOT_FOUND', 'Job description not found.');
  }

  if (!options?.forceRestructure) {
    if (isCachedStructuredJdValid(existing)) {
      return toJobDescriptionDto(existing);
    }

    const cachedRow = await prisma.jobDescription.findFirst({
      where: {
        ownerId,
        contentHash: existing.contentHash,
        id: { not: existing.id },
        requirementsSchemaVersion: CAREER_AI_SCHEMA_VERSION,
        structuringPromptVersion: CAREER_AI_PROMPT_VERSION,
        structuredRequirementsJson: { not: Prisma.DbNull },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const cachedStructured = cachedRow ? isCachedStructuredJdValid(cachedRow) : null;
    if (cachedRow && cachedStructured) {
      const sanitizedCached = sanitizeStructuredJd(cachedStructured);
      const updatedFromCache = await prisma.jobDescription.update({
        where: { id: existing.id },
        data: {
          structuredRequirementsJson:
            sanitizedCached as unknown as Prisma.InputJsonValue,
          requirementsSchemaVersion: CAREER_AI_SCHEMA_VERSION,
          structuringProvider: cachedRow.structuringProvider,
          structuringModel: cachedRow.structuringModel,
          structuringPromptVersion: cachedRow.structuringPromptVersion,
          structuringInputTokens: 0,
          structuringOutputTokens: 0,
          structuringLatencyMs: 0,
          structuringCostUsd: 0,
        },
      });
      return toJobDescriptionDto(updatedFromCache);
    }
  }

  const { structured, usage } = await structureJdText(existing.normalizedText, {
    provider: options?.provider,
  });

  // Guard against concurrent text edits overwriting newer normalizedText with stale requirements.
  await prisma.jobDescription.updateMany({
    where: {
      id: existing.id,
      ownerId,
      contentHash: existing.contentHash,
    },
    data: {
      structuredRequirementsJson: structured as unknown as Prisma.InputJsonValue,
      requirementsSchemaVersion: CAREER_AI_SCHEMA_VERSION,
      structuringProvider: usage.provider,
      structuringModel: usage.model,
      structuringPromptVersion: usage.promptVersion,
      structuringInputTokens: usage.inputTokens,
      structuringOutputTokens: usage.outputTokens,
      structuringLatencyMs: usage.latencyMs,
      structuringCostUsd: usage.estimatedCostUsd,
    },
  });

  const latest = await prisma.jobDescription.findFirst({
    where: { id: existing.id, ownerId },
  });
  if (!latest) {
    throw AppError.notFound('JD_NOT_FOUND', 'Job description not found.');
  }

  return toJobDescriptionDto(latest);
}

export async function deleteJd(ownerId: string, id: string): Promise<void> {
  const existing = await prisma.jobDescription.findFirst({
    where: { id, ownerId },
    select: { id: true },
  });
  if (!existing) {
    throw AppError.notFound('JD_NOT_FOUND', 'Job description not found.');
  }

  await prisma.jobDescription.delete({
    where: { id: existing.id },
  });
}

function isSnapshotCompletelyEmpty(snapshot: ProfileSnapshot): boolean {
  return (
    snapshot.profile === null &&
    snapshot.skills.length === 0 &&
    snapshot.experiences.length === 0 &&
    snapshot.projects.length === 0 &&
    snapshot.education.length === 0 &&
    snapshot.certifications.length === 0
  );
}

function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

export interface AnalyzeJobDescriptionOptions {
  forceReanalyze?: boolean;
  idempotencyKey?: string;
  onProgress?: (event: AnalyzeProgressEvent) => void;
  provider?: LlmProvider;
  snapshotPort?: ProfileSnapshotPort;
}

export interface AnalyzeJobDescriptionResult {
  analysis: CompatibilityAnalysisDto;
  reused: boolean;
}

/**
 * Run deterministic hybrid compatibility analysis for a READY job description.
 * Executes all LLM calls outside any DB transaction and persists the validated
 * 18-section report inside a short transaction with optional Idempotency-Key deduplication.
 */
export async function analyzeJobDescription(
  ownerId: string,
  jdId: string,
  options?: AnalyzeJobDescriptionOptions,
): Promise<AnalyzeJobDescriptionResult> {
  const idempotencyKey = options?.idempotencyKey;

  if (idempotencyKey) {
    const existingByKey = await prisma.compatibilityAnalysis.findFirst({
      where: { ownerId, idempotencyKey },
    });
    if (existingByKey) {
      if (existingByKey.jobDescriptionId !== jdId) {
        throw AppError.conflict(
          'IDEMPOTENCY_KEY_CONFLICT',
          'Idempotency-Key was already used for a different job description.',
        );
      }
      return {
        analysis: toCompatibilityAnalysisDto(existingByKey),
        reused: true,
      };
    }
  }

  const jd = await prisma.jobDescription.findFirst({
    where: { id: jdId, ownerId },
  });
  if (!jd) {
    throw AppError.notFound('JD_NOT_FOUND', 'Job description not found.');
  }
  if (jd.processingStatus !== 'READY') {
    throw AppError.badRequest(
      'JD_NOT_READY',
      'Confirm the job description as READY before running compatibility analysis.',
    );
  }

  options?.onProgress?.({
    stage: 'structuring',
    message: 'Preparing structured JD requirements and portfolio snapshot...',
  });

  let structuredJd = isCachedStructuredJdValid(jd);
  if (!structuredJd) {
    const structuredDto = await structureJobDescription(ownerId, jd.id, {
      forceRestructure: false,
      provider: options?.provider,
    });
    structuredJd = structuredDto.structuredRequirementsJson;
  }

  if (!structuredJd) {
    throw AppError.unprocessable(
      'JD_STRUCTURING_REQUIRED',
      'Unable to obtain structured requirements for this job description.',
    );
  }

  const snapshotPort = options?.snapshotPort ?? prismaProfileSnapshotPort;
  const snapshotResult = await snapshotPort.getSnapshot(ownerId);
  if (isSnapshotCompletelyEmpty(snapshotResult.snapshot)) {
    throw AppError.badRequest(
      'PROFILE_SNAPSHOT_EMPTY',
      'Add your Profile or Portfolio items before running compatibility analysis.',
    );
  }

  // Re-structuring the same contentHash re-numbers REQ-xx IDs, so the cache must be
  // bound to the exact structured requirement set and the deterministic engine version.
  const structuredJdHash = computeStructuredJdHash(structuredJd);

  if (!options?.forceReanalyze) {
    const cachedAnalysis = await prisma.compatibilityAnalysis.findFirst({
      where: {
        ownerId,
        jobDescriptionId: jd.id,
        jdContentHash: jd.contentHash,
        structuredJdHash,
        profileSnapshotHash: snapshotResult.snapshotHash,
        schemaVersion: CAREER_AI_SCHEMA_VERSION,
        promptVersion: COMPATIBILITY_ANALYSIS_PROMPT_VERSION,
        scoringEngineVersion: SCORING_ENGINE_VERSION,
      },
      orderBy: { createdAt: 'desc' },
    });
    if (cachedAnalysis) {
      options?.onProgress?.({
        stage: 'scoring',
        message: 'Reusing matching compatibility analysis for unchanged JD & portfolio...',
      });
      return {
        analysis: toCompatibilityAnalysisDto(cachedAnalysis),
        reused: true,
      };
    }
  }

  options?.onProgress?.({
    stage: 'evaluating',
    message: 'Evaluating JD requirements against your portfolio snapshot...',
  });

  // Evaluate raw portfolio text only: quotes are verified against it, so feeding the
  // AI-written digest would let generated wording pose as evidence (`DEC-064`).
  const now = new Date();
  const profileContext = formatCompactProfileContext(snapshotResult.snapshot, null, { now });

  const { assessment, usage } = await evaluateCompatibilityWithLlm({
    structuredJd,
    normalizedJdText: jd.normalizedText,
    profileContext,
    provider: options?.provider,
  });

  options?.onProgress?.({
    stage: 'scoring',
    message: 'Verifying evidence grounding and computing deterministic scores...',
  });

  const deterministic = buildDeterministicCompatibilityReport({
    structuredJd,
    assessment,
    snapshot: snapshotResult.snapshot,
    validSourceIds: snapshotResult.validSourceIds,
    usedAiDigest: false,
    now,
    evaluator: { model: usage.model, fallbackFromModel: usage.fallbackFromModel },
  });

  try {
    const created = await prisma.$transaction(async (tx) => {
      return tx.compatibilityAnalysis.create({
        data: {
          ownerId,
          jobDescriptionId: jd.id,
          overallScore: deterministic.overallScore,
          confidenceLevel: deterministic.confidenceLevel,
          schemaVersion: CAREER_AI_SCHEMA_VERSION,
          categoryScoresJson:
            deterministic.categoryScores as unknown as Prisma.InputJsonValue,
          reportJson: deterministic.report as unknown as Prisma.InputJsonValue,
          profileSnapshotJson:
            snapshotResult.snapshot as unknown as Prisma.InputJsonValue,
          profileSnapshotHash: snapshotResult.snapshotHash,
          jdContentHash: jd.contentHash,
          structuredJdHash: deterministic.structuredJdHash,
          scoringEngineVersion: SCORING_ENGINE_VERSION,
          idempotencyKey: idempotencyKey ?? null,
          provider: usage.provider,
          model: usage.model,
          promptVersion: usage.promptVersion,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          latencyMs: usage.latencyMs,
          estimatedCostUsd: usage.estimatedCostUsd,
        },
      });
    });

    return {
      analysis: toCompatibilityAnalysisDto(created, { isProfileStale: false }),
      reused: false,
    };
  } catch (error) {
    if (idempotencyKey && isUniqueConstraintError(error)) {
      const raced = await prisma.compatibilityAnalysis.findFirst({
        where: { ownerId, idempotencyKey },
      });
      if (raced) {
        if (raced.jobDescriptionId !== jd.id) {
          throw AppError.conflict(
            'IDEMPOTENCY_KEY_CONFLICT',
            'Idempotency-Key was already used for a different job description.',
          );
        }
        return {
          analysis: toCompatibilityAnalysisDto(raced),
          reused: true,
        };
      }
    }
    throw error;
  }
}

export async function listJdAnalyses(
  ownerId: string,
  jdId: string,
): Promise<CompatibilityAnalysisSummaryDto[]> {
  const jd = await prisma.jobDescription.findFirst({
    where: { id: jdId, ownerId },
    select: { id: true },
  });
  if (!jd) {
    throw AppError.notFound('JD_NOT_FOUND', 'Job description not found.');
  }

  const [rows, totalCount, currentSnapshot] = await Promise.all([
    prisma.compatibilityAnalysis.findMany({
      where: { ownerId, jobDescriptionId: jd.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      omit: {
        categoryScoresJson: true,
        reportJson: true,
        profileSnapshotJson: true,
      },
    }),
    prisma.compatibilityAnalysis.count({
      where: { ownerId, jobDescriptionId: jd.id },
    }),
    prismaProfileSnapshotPort.getSnapshot(ownerId),
  ]);

  return rows.map((row, index) =>
    toCompatibilityAnalysisSummaryDto(row, {
      runNumber: Math.max(1, totalCount - index),
      isProfileStale: row.profileSnapshotHash !== currentSnapshot.snapshotHash,
    }),
  );
}

export async function getCompatibilityAnalysis(
  ownerId: string,
  analysisId: string,
): Promise<CompatibilityAnalysisDto> {
  const [row, currentSnapshot] = await Promise.all([
    prisma.compatibilityAnalysis.findFirst({
      where: { id: analysisId, ownerId },
    }),
    prismaProfileSnapshotPort.getSnapshot(ownerId),
  ]);
  if (!row) {
    throw AppError.notFound('ANALYSIS_NOT_FOUND', 'Compatibility analysis not found.');
  }

  return toCompatibilityAnalysisDto(row, {
    isProfileStale: row.profileSnapshotHash !== currentSnapshot.snapshotHash,
  });
}
