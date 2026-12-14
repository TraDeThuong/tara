import {
  CAREER_AI_SCHEMA_VERSION,
  CompatibilityReportSchema,
  CvContentSchema,
  type CompatibilityReport,
  type CvExportFormat,
  type ExportCvEventResultDto,
  type GenerateCvBody,
  type TailoredCvDto,
  type TailoredCvSummaryDto,
  type UpdateCvBody,
} from '@tara/contracts';
import { Prisma } from '../../../generated/prisma/client.js';
import { prisma } from '../../../shared/db/prisma.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { logger } from '../../../shared/logging/logger.js';
import {
  computeStructuredJdHash,
  formatCompactProfileContext,
  isCachedStructuredJdValid,
  prismaProfileSnapshotPort,
  SCORING_ENGINE_VERSION,
  type ProfileSnapshotPort,
} from '../analysis/index.js';
import { toTailoredCvDto, toTailoredCvSummaryDto } from '../career-ai.mappers.js';
import { structureJobDescription } from '../career-ai.service.js';
import type { LlmProvider } from '../llm/index.js';
import {
  assembleCvContent,
  collectCvContentSourceIds,
  generateTailoredCvDraft,
} from './cv-generator.js';
import { formatCvMarkdown } from './cv-markdown.formatter.js';

const VERSION_ALLOCATION_MAX_ATTEMPTS = 3;

function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

function cvNotFound(): AppError {
  return AppError.notFound('CV_VERSION_NOT_FOUND', 'Tailored CV version not found.');
}

async function findOwnedCvOrThrow(ownerId: string, versionId: string) {
  const row = await prisma.tailoredCvVersion.findFirst({
    where: { id: versionId, ownerId },
  });
  if (!row) throw cvNotFound();
  return row;
}

async function findCvByIdempotencyKey(
  ownerId: string,
  jdId: string,
  idempotencyKey: string,
): Promise<TailoredCvDto | null> {
  const existing = await prisma.tailoredCvVersion.findFirst({
    where: { ownerId, idempotencyKey },
  });
  if (!existing) return null;
  if (existing.jobDescriptionId !== jdId) {
    throw AppError.conflict(
      'IDEMPOTENCY_KEY_CONFLICT',
      'Idempotency-Key was already used for a different job description.',
    );
  }
  return toTailoredCvDto(existing);
}

function parseStoredReport(reportJson: unknown): CompatibilityReport | null {
  const parsed = CompatibilityReportSchema.safeParse(reportJson);
  return parsed.success ? parsed.data : null;
}

export interface GenerateTailoredCvOptions {
  idempotencyKey?: string;
  provider?: LlmProvider;
  snapshotPort?: ProfileSnapshotPort;
}

export interface GenerateTailoredCvResult {
  cv: TailoredCvDto;
  reused: boolean;
}

/**
 * Generate a new grounded tailored CV version for a READY job description.
 * The LLM call runs outside any transaction; a short transaction then allocates
 * the next monotonic `versionNumber` (retrying on `UNIQUE(jobDescriptionId, versionNumber)`).
 */
export async function generateTailoredCv(
  ownerId: string,
  jdId: string,
  body: GenerateCvBody,
  options?: GenerateTailoredCvOptions,
): Promise<GenerateTailoredCvResult> {
  const idempotencyKey = options?.idempotencyKey;
  if (idempotencyKey) {
    const reused = await findCvByIdempotencyKey(ownerId, jdId, idempotencyKey);
    if (reused) return { cv: reused, reused: true };
  }

  const jd = await prisma.jobDescription.findFirst({ where: { id: jdId, ownerId } });
  if (!jd) {
    throw AppError.notFound('JD_NOT_FOUND', 'Job description not found.');
  }
  if (jd.processingStatus !== 'READY') {
    throw AppError.badRequest(
      'JD_NOT_READY',
      'Confirm the job description as READY before generating a tailored CV.',
    );
  }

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

  // Tailoring guidance: the requested analysis, otherwise the latest one for this JD.
  const analysisRow = body.compatibilityAnalysisId
    ? await prisma.compatibilityAnalysis.findFirst({
        where: { id: body.compatibilityAnalysisId, ownerId, jobDescriptionId: jd.id },
      })
    : await prisma.compatibilityAnalysis.findFirst({
        where: { ownerId, jobDescriptionId: jd.id },
        orderBy: { createdAt: 'desc' },
      });
  if (body.compatibilityAnalysisId && !analysisRow) {
    throw AppError.notFound(
      'ANALYSIS_NOT_FOUND',
      'Compatibility analysis not found for this job description.',
    );
  }

  // Facts always come from the owner's current portfolio, so edits made after the
  // analysis are reflected and never contradicted by a stale snapshot.
  const snapshotPort = options?.snapshotPort ?? prismaProfileSnapshotPort;
  const { snapshot, snapshotHash } = await snapshotPort.getSnapshot(ownerId);
  if (!snapshot.profile) {
    throw AppError.badRequest(
      'PROFILE_REQUIRED',
      'Create your Profile before generating a tailored CV.',
    );
  }

  // Guidance from an outdated analysis (other REQ ids, older portfolio, older scoring rules)
  // would steer the CV toward matches that no longer hold.
  const isAnalysisCurrent =
    analysisRow !== null &&
    analysisRow.structuredJdHash === computeStructuredJdHash(structuredJd) &&
    analysisRow.profileSnapshotHash === snapshotHash &&
    analysisRow.scoringEngineVersion === SCORING_ENGINE_VERSION;
  const report = isAnalysisCurrent ? parseStoredReport(analysisRow.reportJson) : null;

  const { draft, usage } = await generateTailoredCvDraft({
    profileContext: formatCompactProfileContext(snapshot, null),
    structuredJd,
    report,
    provider: options?.provider,
  });

  const { content, warnings } = assembleCvContent(snapshot, draft, {
    structuredJd,
    snapshotHash,
    now: new Date(),
    extraWarnings:
      analysisRow && !isAnalysisCurrent
        ? ['The compatibility analysis is outdated, so it was not used as guidance; re-analyze the JD first for a better-targeted CV.']
        : [],
  });
  if (warnings.length > 0) {
    logger.warn({ jdId: jd.id, warnings }, 'Tailored CV grounding adjustments applied');
  }

  const baseTitle = body.title ?? jd.title ?? structuredJd.roleTitle ?? 'Tailored CV';

  for (let attempt = 1; attempt <= VERSION_ALLOCATION_MAX_ATTEMPTS; attempt += 1) {
    try {
      const created = await prisma.$transaction(async (tx) => {
        const aggregate = await tx.tailoredCvVersion.aggregate({
          where: { jobDescriptionId: jd.id },
          _max: { versionNumber: true },
        });
        const versionNumber = (aggregate._max.versionNumber ?? 0) + 1;

        return tx.tailoredCvVersion.create({
          data: {
            ownerId,
            jobDescriptionId: jd.id,
            compatibilityAnalysisId: analysisRow?.id ?? null,
            versionNumber,
            title: body.title ? baseTitle : `${baseTitle} · v${versionNumber}`,
            templateId: body.templateId,
            schemaVersion: CAREER_AI_SCHEMA_VERSION,
            contentJson: content as unknown as Prisma.InputJsonValue,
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
      return { cv: toTailoredCvDto(created), reused: false };
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;

      if (idempotencyKey) {
        const raced = await findCvByIdempotencyKey(ownerId, jd.id, idempotencyKey);
        if (raced) return { cv: raced, reused: true };
      }
      if (attempt === VERSION_ALLOCATION_MAX_ATTEMPTS) {
        throw AppError.conflict(
          'CV_VERSION_CONFLICT',
          'Could not allocate a CV version number due to concurrent generation. Please retry.',
        );
      }
    }
  }

  // Unreachable: the loop either returns or throws.
  throw AppError.internal();
}

export async function listJdCvVersions(
  ownerId: string,
  jdId: string,
): Promise<TailoredCvSummaryDto[]> {
  const jd = await prisma.jobDescription.findFirst({
    where: { id: jdId, ownerId },
    select: { id: true },
  });
  if (!jd) {
    throw AppError.notFound('JD_NOT_FOUND', 'Job description not found.');
  }

  const rows = await prisma.tailoredCvVersion.findMany({
    where: { ownerId, jobDescriptionId: jd.id },
    omit: { contentJson: true },
    orderBy: { versionNumber: 'desc' },
  });
  return rows.map(toTailoredCvSummaryDto);
}

export async function getTailoredCv(ownerId: string, versionId: string): Promise<TailoredCvDto> {
  return toTailoredCvDto(await findOwnedCvOrThrow(ownerId, versionId));
}

/**
 * Apply owner edits to a CV version. Never touches base Portfolio records.
 * Non-skill entities must already belong to this version's grounded snapshot, while
 * skills may also reference any skill currently owned by the same user so removed
 * or omitted portfolio skills can be added back in the editor.
 */
export async function updateTailoredCv(
  ownerId: string,
  versionId: string,
  body: UpdateCvBody,
): Promise<TailoredCvDto> {
  const existing = await findOwnedCvOrThrow(ownerId, versionId);

  const data: Prisma.TailoredCvVersionUpdateInput = {
    ...(body.title !== undefined ? { title: body.title } : {}),
    ...(body.templateId !== undefined ? { templateId: body.templateId } : {}),
  };

  if (body.contentJson !== undefined) {
    const stored = CvContentSchema.safeParse(existing.contentJson);
    const storedAllowedIds = new Set(stored.success ? stored.data.groundedSourceIds : []);
    const referencedSkillIds = new Set<string>();
    for (const group of body.contentJson.skills) {
      for (const item of group.items) referencedSkillIds.add(item.sourceId);
    }
    const referencedNonSkillIds = new Set<string>();
    for (const item of body.contentJson.experiences) referencedNonSkillIds.add(item.sourceId);
    for (const item of body.contentJson.projects) referencedNonSkillIds.add(item.sourceId);
    for (const item of body.contentJson.education) referencedNonSkillIds.add(item.sourceId);
    for (const item of body.contentJson.certifications) referencedNonSkillIds.add(item.sourceId);

    const hasNewSkillIds = [...referencedSkillIds].some((id) => !storedAllowedIds.has(id));
    const ownedSkillIds = hasNewSkillIds
      ? new Set(
          (
            await prisma.skill.findMany({
              where: { ownerId },
              select: { id: true },
            })
          ).map((s) => s.id),
        )
      : new Set<string>();

    const unknownIds = [
      ...[...referencedNonSkillIds].filter((id) => !storedAllowedIds.has(id)),
      ...[...referencedSkillIds].filter((id) => !storedAllowedIds.has(id) && !ownedSkillIds.has(id)),
    ];
    if (unknownIds.length > 0) {
      throw AppError.badRequest(
        'CV_SOURCE_ID_INVALID',
        'CV content references portfolio entities that this version was not grounded in.',
        { unknownSourceIds: unknownIds },
      );
    }

    // Keep non-entity anchors (the Profile id) plus every entity still referenced.
    const storedEntityIds = stored.success
      ? collectCvContentSourceIds(stored.data)
      : new Set<string>();
    const nonEntityAnchors = [...storedAllowedIds].filter((id) => !storedEntityIds.has(id));
    const groundedSourceIds = [
      ...new Set([...nonEntityAnchors, ...collectCvContentSourceIds(body.contentJson)]),
    ];
    const tailoringMeta =
      body.contentJson.tailoringMeta ??
      (stored.success ? stored.data.tailoringMeta : undefined);
    data.contentJson = {
      ...body.contentJson,
      groundedSourceIds,
      ...(tailoringMeta !== undefined ? { tailoringMeta } : {}),
    } as unknown as Prisma.InputJsonValue;
  }

  if (Object.keys(data).length === 0) {
    return toTailoredCvDto(existing);
  }

  const updated = await prisma.tailoredCvVersion.update({
    where: { id: existing.id },
    data,
  });
  return toTailoredCvDto(updated);
}

export async function deleteTailoredCv(ownerId: string, versionId: string): Promise<void> {
  const existing = await findOwnedCvOrThrow(ownerId, versionId);
  await prisma.tailoredCvVersion.delete({ where: { id: existing.id } });
}

export async function recordCvExportEvent(
  ownerId: string,
  versionId: string,
  format: CvExportFormat,
): Promise<ExportCvEventResultDto> {
  const existing = await findOwnedCvOrThrow(ownerId, versionId);

  let markdown: string | undefined;
  if (format === 'MARKDOWN') {
    const parsed = CvContentSchema.safeParse(existing.contentJson);
    if (!parsed.success) {
      throw AppError.unprocessable(
        'CV_CONTENT_INVALID',
        'Stored CV content does not match the current CV schema.',
      );
    }
    markdown = formatCvMarkdown(parsed.data);
  }

  const updated = await prisma.tailoredCvVersion.update({
    where: { id: existing.id },
    data: { lastExportedAt: new Date() },
    select: { lastExportedAt: true },
  });

  return {
    lastExportedAt: (updated.lastExportedAt ?? new Date()).toISOString(),
    ...(markdown !== undefined ? { markdown } : {}),
  };
}
