import type {
  CompatibilityAnalysis,
  JobDescription,
  TailoredCvVersion,
} from '../../generated/prisma/client.js';
import type {
  CategoryScoreItem,
  CompatibilityAnalysisDto,
  CompatibilityAnalysisSummaryDto,
  CompatibilityReport,
  CvContent,
  CvTemplateId,
  JobDescriptionDto,
  StructuredJd,
  TailoredCvDto,
  TailoredCvSummaryDto,
} from '@tara/contracts';
import { hashPersistedStructuredJd } from './analysis/jd-structurer.js';

function decimalToNumber(value: { toNumber(): number } | null | undefined): number | null {
  return value ? value.toNumber() : null;
}

export function toJobDescriptionDto(row: JobDescription): JobDescriptionDto {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location,
    employmentType: row.employmentType,
    sourceType: row.sourceType,
    sourceUrl: row.sourceUrl,
    rawExtractedText: row.rawExtractedText,
    normalizedText: row.normalizedText,
    contentHash: row.contentHash,
    processingStatus: row.processingStatus,
    extractionMetaJson:
      (row.extractionMetaJson as Record<string, unknown> | null) ?? null,
    extractionErrorCode: row.extractionErrorCode,
    extractionErrorMessage: row.extractionErrorMessage,
    structuredRequirementsJson:
      (row.structuredRequirementsJson as StructuredJd | null) ?? null,
    requirementsSchemaVersion: row.requirementsSchemaVersion,
    structuringProvider: row.structuringProvider,
    structuringModel: row.structuringModel,
    structuringPromptVersion: row.structuringPromptVersion,
    structuringInputTokens: row.structuringInputTokens,
    structuringOutputTokens: row.structuringOutputTokens,
    structuringLatencyMs: row.structuringLatencyMs,
    structuringCostUsd: decimalToNumber(row.structuringCostUsd),
    structuredJdHash: hashPersistedStructuredJd(row.structuredRequirementsJson),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toCompatibilityAnalysisSummaryDto(
  row: CompatibilityAnalysis,
): CompatibilityAnalysisSummaryDto {
  return {
    id: row.id,
    jobDescriptionId: row.jobDescriptionId,
    overallScore: row.overallScore,
    confidenceLevel: row.confidenceLevel,
    schemaVersion: row.schemaVersion,
    provider: row.provider,
    model: row.model,
    promptVersion: row.promptVersion,
    scoringEngineVersion: row.scoringEngineVersion,
    structuredJdHash: row.structuredJdHash,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    latencyMs: row.latencyMs,
    estimatedCostUsd: decimalToNumber(row.estimatedCostUsd),
    createdAt: row.createdAt.toISOString(),
  };
}

export function toCompatibilityAnalysisDto(
  row: CompatibilityAnalysis,
): CompatibilityAnalysisDto {
  return {
    ...toCompatibilityAnalysisSummaryDto(row),
    categoryScoresJson: row.categoryScoresJson as CategoryScoreItem[],
    reportJson: row.reportJson as CompatibilityReport,
    profileSnapshotJson: row.profileSnapshotJson as Record<string, unknown>,
    profileSnapshotHash: row.profileSnapshotHash,
    jdContentHash: row.jdContentHash,
  };
}

export type TailoredCvSummaryRow = Omit<TailoredCvVersion, 'contentJson'>;

export function toTailoredCvSummaryDto(row: TailoredCvSummaryRow): TailoredCvSummaryDto {
  return {
    id: row.id,
    jobDescriptionId: row.jobDescriptionId,
    compatibilityAnalysisId: row.compatibilityAnalysisId,
    versionNumber: row.versionNumber,
    title: row.title,
    templateId: row.templateId as CvTemplateId,
    schemaVersion: row.schemaVersion,
    lastExportedAt: row.lastExportedAt ? row.lastExportedAt.toISOString() : null,
    provider: row.provider,
    model: row.model,
    promptVersion: row.promptVersion,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toTailoredCvDto(row: TailoredCvVersion): TailoredCvDto {
  return {
    ...toTailoredCvSummaryDto(row),
    contentJson: row.contentJson as CvContent,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    latencyMs: row.latencyMs,
    estimatedCostUsd: decimalToNumber(row.estimatedCostUsd),
  };
}
