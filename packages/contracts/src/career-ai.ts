import { z } from 'zod';
import { PaginationQuerySchema } from './api.js';
import {
  AnalysisConfidenceSchema,
  EmploymentTypeSchema,
  JdProcessingStatusSchema,
  JdSourceTypeSchema,
  SkillProficiencySchema,
} from './enums.js';

export const JD_MAX_CHARS = 25_000;
export const CAREER_AI_SCHEMA_VERSION = '1.0.0' as const;

// ---------------------------------------------------------------------------
// Domain Enums & Value Sets
// ---------------------------------------------------------------------------

export const JdRequirementCategoryValues = [
  'JOB_OVERVIEW',
  'RESPONSIBILITY',
  'TECHNICAL_SKILL',
  'WORK_EXPERIENCE',
  'PROJECT_EXPERIENCE',
  'EDUCATION',
  'CERTIFICATION',
  'LANGUAGE',
  'SOFT_SKILL',
  'ELIGIBILITY_LOCATION',
  'APPLICATION_PROCESS',
  'OTHER',
  'SENIORITY',
] as const;
export const JdRequirementCategorySchema = z.enum(JdRequirementCategoryValues);
export type JdRequirementCategory = z.infer<typeof JdRequirementCategorySchema>;

export const JdRequirementImportanceValues = ['MANDATORY', 'PREFERRED'] as const;
export const JdRequirementImportanceSchema = z.enum(JdRequirementImportanceValues);
export type JdRequirementImportance = z.infer<typeof JdRequirementImportanceSchema>;

export const JdRequirementOriginValues = ['EXPLICIT', 'INFERRED'] as const;
export const JdRequirementOriginSchema = z.enum(JdRequirementOriginValues);
export type JdRequirementOrigin = z.infer<typeof JdRequirementOriginSchema>;

export const JdHiringStatusValues = ['ACTIVE', 'TALENT_POOL', 'UNKNOWN'] as const;
export const JdHiringStatusSchema = z.enum(JdHiringStatusValues);
export type JdHiringStatus = z.infer<typeof JdHiringStatusSchema>;

export const RequirementMatchStatusValues = [
  'MATCHED',
  'PARTIALLY_MATCHED',
  'NOT_EVIDENCED',
  'NOT_MET',
  'NOT_APPLICABLE',
] as const;
export const RequirementMatchStatusSchema = z.enum(RequirementMatchStatusValues);
export type RequirementMatchStatus = z.infer<typeof RequirementMatchStatusSchema>;

export const ScoringCategoryValues = [
  'TECHNICAL_SKILLS',
  'WORK_EXPERIENCE',
  'PROJECT_EXPERIENCE',
  'EDUCATION_CERTIFICATIONS',
  'LANGUAGE_OTHER',
] as const;
export const ScoringCategorySchema = z.enum(ScoringCategoryValues);
export type ScoringCategory = z.infer<typeof ScoringCategorySchema>;

export const ApplicationVerdictValues = [
  'STRONG_YES',
  'YES_WITH_TAILORING',
  'STRETCH',
  'NOT_RECOMMENDED_YET',
] as const;
export const ApplicationVerdictSchema = z.enum(ApplicationVerdictValues);
export type ApplicationVerdict = z.infer<typeof ApplicationVerdictSchema>;

export const EvidenceSourceTypeValues = [
  'PROFILE',
  'SKILL',
  'EXPERIENCE',
  'PROJECT',
  'EDUCATION',
  'CERTIFICATION',
] as const;
export const EvidenceSourceTypeSchema = z.enum(EvidenceSourceTypeValues);
export type EvidenceSourceType = z.infer<typeof EvidenceSourceTypeSchema>;

export const RoadmapPriorityValues = ['HIGH', 'MEDIUM', 'LOW'] as const;
export const RoadmapPrioritySchema = z.enum(RoadmapPriorityValues);
export type RoadmapPriority = z.infer<typeof RoadmapPrioritySchema>;

export const RoadmapClassificationValues = ['CORE_FOR_JD', 'SUPPORTING'] as const;
export const RoadmapClassificationSchema = z.enum(RoadmapClassificationValues);
export type RoadmapClassification = z.infer<typeof RoadmapClassificationSchema>;

export const CvTemplateIdValues = ['classic-ats', 'modern-clean'] as const;
export const CvTemplateIdSchema = z.enum(CvTemplateIdValues);
export type CvTemplateId = z.infer<typeof CvTemplateIdSchema>;

export const CvExportFormatValues = ['PRINT_PDF', 'MARKDOWN'] as const;
export const CvExportFormatSchema = z.enum(CvExportFormatValues);
export type CvExportFormat = z.infer<typeof CvExportFormatSchema>;

// ---------------------------------------------------------------------------
// JD Ingestion & CRUD Contracts
// ---------------------------------------------------------------------------

const optionalMetadataString = z.string().trim().min(1).max(200).optional();
const optionalHttpUrl = z
  .url()
  .refine(
    (value) => value.startsWith('http://') || value.startsWith('https://'),
    'URL must start with http:// or https://',
  );

export const CreatePasteJdBodySchema = z.object({
  sourceType: z.literal('PASTE').default('PASTE'),
  rawText: z.string().trim().min(1, 'Job description text is required.').max(JD_MAX_CHARS),
  title: optionalMetadataString,
  company: optionalMetadataString,
  location: optionalMetadataString,
  employmentType: EmploymentTypeSchema.optional(),
  sourceUrl: optionalHttpUrl.optional(),
});
export type CreatePasteJdBody = z.infer<typeof CreatePasteJdBodySchema>;

export const FetchUrlJdBodySchema = z.object({
  url: optionalHttpUrl,
  title: optionalMetadataString,
  company: optionalMetadataString,
  location: optionalMetadataString,
  employmentType: EmploymentTypeSchema.optional(),
});
export type FetchUrlJdBody = z.infer<typeof FetchUrlJdBodySchema>;

export const UpdateJdBodySchema = z.object({
  title: z.string().trim().max(200).nullable().optional(),
  company: z.string().trim().max(200).nullable().optional(),
  location: z.string().trim().max(200).nullable().optional(),
  employmentType: EmploymentTypeSchema.nullable().optional(),
  normalizedText: z.string().trim().min(1).max(JD_MAX_CHARS).optional(),
  confirmReady: z.boolean().optional(),
});
export type UpdateJdBody = z.infer<typeof UpdateJdBodySchema>;

export const JdListQuerySchema = PaginationQuerySchema.extend({
  status: JdProcessingStatusSchema.optional(),
});
export type JdListQuery = z.infer<typeof JdListQuerySchema>;

export const StructureJdBodySchema = z.object({
  forceRestructure: z.boolean().optional().default(false),
});
export type StructureJdBody = z.infer<typeof StructureJdBodySchema>;

// ---------------------------------------------------------------------------
// Structured JD Requirements (LLM Output Contract)
// ---------------------------------------------------------------------------

export const StructuredResponsibilitySchema = z.object({
  respId: z.string().min(1),
  statement: z.string().min(1),
  keywords: z.array(z.string()),
});
export type StructuredResponsibility = z.infer<typeof StructuredResponsibilitySchema>;

export const StructuredRequirementSchema = z.object({
  reqId: z.string().min(1),
  category: JdRequirementCategorySchema,
  importance: JdRequirementImportanceSchema,
  originType: JdRequirementOriginSchema,
  statement: z.string().min(1),
  keywords: z.array(z.string()),
  /** Subset of `keywords` that are interchangeable alternatives ("Java, Kotlin or TypeScript"). */
  anyOfKeywords: z.array(z.string()).optional(),
  /** Alternate track this item applies to ("Mobile", "Frontend"); null when it applies to everyone. */
  track: z.string().nullable().optional(),
  /** Gate such as "under 2 years of experience" or "available full-time": checked, never scored. */
  isEntryCondition: z.boolean().optional(),
});
export type StructuredRequirement = z.infer<typeof StructuredRequirementSchema>;

export const StructuredJdSchema = z.object({
  schemaVersion: z.literal(CAREER_AI_SCHEMA_VERSION),
  roleTitle: z.string().nullable(),
  seniorityLevel: z.string().nullable(),
  domain: z.string().nullable(),
  hiringStatus: JdHiringStatusSchema,
  targetTimeline: z.string().nullable(),
  region: z.string().nullable(),
  summary: z.string().min(1),
  responsibilities: z.array(StructuredResponsibilitySchema),
  requirements: z.array(StructuredRequirementSchema).min(1),
});
export type StructuredJd = z.infer<typeof StructuredJdSchema>;

/** Strict LLM output variant: every field is required so JSON-schema mode always emits it. */
export const LlmStructuredJdSchema = StructuredJdSchema.extend({
  requirements: z
    .array(
      StructuredRequirementSchema.extend({
        anyOfKeywords: z.array(z.string()),
        track: z.string().nullable(),
        isEntryCondition: z.boolean(),
      }),
    )
    .min(1),
});

export const JobDescriptionDtoSchema = z.object({
  id: z.string().uuid(),
  title: z.string().nullable(),
  company: z.string().nullable(),
  location: z.string().nullable(),
  employmentType: EmploymentTypeSchema.nullable(),
  sourceType: JdSourceTypeSchema,
  sourceUrl: z.string().nullable(),
  rawExtractedText: z.string(),
  normalizedText: z.string(),
  contentHash: z.string(),
  processingStatus: JdProcessingStatusSchema,
  extractionMetaJson: z.record(z.string(), z.unknown()).nullable(),
  extractionErrorCode: z.string().nullable(),
  extractionErrorMessage: z.string().nullable(),
  structuredRequirementsJson: StructuredJdSchema.nullable(),
  requirementsSchemaVersion: z.string().nullable(),
  structuringProvider: z.string().nullable(),
  structuringModel: z.string().nullable(),
  structuringPromptVersion: z.string().nullable(),
  structuringInputTokens: z.number().int().nullable(),
  structuringOutputTokens: z.number().int().nullable(),
  structuringLatencyMs: z.number().int().nullable(),
  structuringCostUsd: z.number().nullable(),
  /** SHA-256 of the canonical cached StructuredJd; null when not structured yet. */
  structuredJdHash: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type JobDescriptionDto = z.infer<typeof JobDescriptionDtoSchema>;

// ---------------------------------------------------------------------------
// Compatibility Analysis Contracts (LLM Assessment + 18-Section Report)
// ---------------------------------------------------------------------------

export const LlmRequirementEvaluationSchema = z.object({
  reqId: z.string().min(1),
  matchStatus: RequirementMatchStatusSchema,
  evidenceIds: z.array(z.string()),
  partialReason: z.string().nullable(),
  missingAspect: z.string().nullable(),
  gapNote: z.string().nullable(),
});
export type LlmRequirementEvaluation = z.infer<typeof LlmRequirementEvaluationSchema>;

export const LlmCategoryRationaleSchema = z.object({
  category: ScoringCategorySchema,
  rationale: z.string().min(1),
});
export type LlmCategoryRationale = z.infer<typeof LlmCategoryRationaleSchema>;

export const EvidenceItemSchema = z.object({
  evidenceId: z.string().min(1),
  requirementId: z.string().min(1),
  sourceType: EvidenceSourceTypeSchema,
  sourceId: z.string().min(1),
  quotedSnippet: z.string().min(1),
  connectionExplanation: z.string().min(1),
});
export type EvidenceItem = z.infer<typeof EvidenceItemSchema>;

export const SkillRoadmapItemSchema = z.object({
  skill: z.string().min(1),
  reason: z.string().min(1),
  relatedReqIds: z.array(z.string()),
  priority: RoadmapPrioritySchema,
  prerequisiteKnowledge: z.string().min(1),
  expectedOutcome: z.string().min(1),
  learningOrder: z.number().int().min(1),
  classification: RoadmapClassificationSchema,
});
export type SkillRoadmapItem = z.infer<typeof SkillRoadmapItemSchema>;

export const ExperienceGapAnalysisSchema = z.object({
  yearsAssessment: z.string().min(1),
  seniorityAlignment: z.string().min(1),
  domainGaps: z.array(z.string()),
  summary: z.string().min(1),
});

export const TechnicalSkillsGapAnalysisSchema = z.object({
  matched: z.array(z.string()),
  partial: z.array(z.string()),
  missing: z.array(z.string()),
  overqualified: z.array(z.string()),
});
export type TechnicalSkillsGapAnalysis = z.infer<typeof TechnicalSkillsGapAnalysisSchema>;

export const ProjectRelevanceAnalysisSchema = z.object({
  relevantProjects: z.array(z.string()),
  missingProjectProof: z.array(z.string()),
  summary: z.string().min(1),
});

export const EducationCertificationMatchSchema = z.object({
  status: z.string().min(1),
  details: z.string().min(1),
  notes: z.string().min(1),
});

export const LanguageSoftSkillsAssessmentSchema = z.object({
  languageStatus: z.string().min(1),
  softSkillsStatus: z.string().min(1),
  notes: z.string().min(1),
});

export const ApplicationRecommendationsSchema = z.object({
  shouldApply: ApplicationVerdictSchema,
  positioningStrategy: z.string().min(1),
  summary: z.string().min(1),
});

export const ExecutiveSummarySchema = z.object({
  summary: z.string().min(1),
  verdict: z.string().min(1),
});

/**
 * Compact LLM output schema: emits canonical requirementEvaluations[] + narratives
 * so TypeScript can deterministically compute scores and derive sections 2, 3, 4, 5, 6, 18.
 */
export const LlmCompatibilityAssessmentSchema = z.object({
  schemaVersion: z.literal(CAREER_AI_SCHEMA_VERSION),
  executiveSummary: ExecutiveSummarySchema,
  categoryRationales: z.array(LlmCategoryRationaleSchema),
  requirementEvaluations: z.array(LlmRequirementEvaluationSchema).min(1),
  experienceGapAnalysis: ExperienceGapAnalysisSchema,
  technicalSkillsGapAnalysis: TechnicalSkillsGapAnalysisSchema,
  projectRelevanceAnalysis: ProjectRelevanceAnalysisSchema,
  educationCertificationMatch: EducationCertificationMatchSchema,
  languageSoftSkillsAssessment: LanguageSoftSkillsAssessmentSchema,
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  improvementRecommendations: z.array(z.string()),
  skillDevelopmentRoadmap: z.array(SkillRoadmapItemSchema),
  applicationRecommendations: ApplicationRecommendationsSchema,
  evidenceMap: z.array(EvidenceItemSchema),
});
export type LlmCompatibilityAssessment = z.infer<typeof LlmCompatibilityAssessmentSchema>;

export const CategoryScoreItemSchema = z.object({
  category: ScoringCategorySchema,
  weightEffective: z.number().min(0).max(1),
  score: z.number().int().min(0).max(100),
  status: z.enum(['ACTIVE', 'NOT_APPLICABLE']),
  rationale: z.string(),
});
export type CategoryScoreItem = z.infer<typeof CategoryScoreItemSchema>;

/**
 * How the final per-requirement status was decided:
 * - MODEL: accepted from the LLM evaluation as-is
 * - DOWNGRADED: positive LLM claim without verified evidence -> NOT_EVIDENCED
 * - SYNTHESIZED: requirement omitted by the LLM -> NOT_EVIDENCED
 * - RULE_NOT_APPLICABLE: administrative category forced to NOT_APPLICABLE
 * - RULE_OVERRIDE: LLM marked an evaluative requirement NOT_APPLICABLE -> NOT_EVIDENCED
 * - RULE_CAPPED: LLM status lowered because the evidence is too weak, unrelated, or contradicted
 * - RULE_COMPUTED: decided from recorded dates (maximum-experience gates), not by the LLM
 * - OTHER_TRACK: requirement belongs to a JD track other than the best-fitting one
 */
export const RequirementStatusSourceValues = [
  'MODEL',
  'DOWNGRADED',
  'SYNTHESIZED',
  'RULE_NOT_APPLICABLE',
  'RULE_OVERRIDE',
  'RULE_CAPPED',
  'RULE_COMPUTED',
  'OTHER_TRACK',
] as const;
export const RequirementStatusSourceSchema = z.enum(RequirementStatusSourceValues);
export type RequirementStatusSource = z.infer<typeof RequirementStatusSourceSchema>;

/** Self-contained per-requirement result (frozen copy of the analyzed StructuredJd requirement). */
export const RequirementResultSchema = z.object({
  reqId: z.string(),
  statement: z.string(),
  category: JdRequirementCategorySchema,
  scoringCategory: ScoringCategorySchema,
  importance: JdRequirementImportanceSchema,
  originType: JdRequirementOriginSchema,
  keywords: z.array(z.string()),
  matchStatus: RequirementMatchStatusSchema,
  statusSource: RequirementStatusSourceSchema,
  /** Effective weight inside the category denominator; 0 when excluded from scoring. */
  scoringWeight: z.number().min(0),
  excludedFromScore: z.boolean(),
  evidenceIds: z.array(z.string()),
  partialReason: z.string().nullable(),
  missingAspect: z.string().nullable(),
  gapNote: z.string().nullable(),
  anyOfKeywords: z.array(z.string()).optional(),
  track: z.string().nullable().optional(),
  isEntryCondition: z.boolean().optional(),
});
export type RequirementResult = z.infer<typeof RequirementResultSchema>;

export const CompatibilityScoringMetaSchema = z.object({
  scoringEngineVersion: z.string(),
  structuredJdHash: z.string(),
  /** Original LLM verdict when the deterministic guardrail lowered it; otherwise null. */
  modelVerdict: ApplicationVerdictSchema.nullable(),
  verdictAdjustmentReason: z.string().nullable(),
  draftItemsIncluded: z.number().int().min(0),
  usedAiDigest: z.boolean().optional(),
  uncappedScore: z.number().int().min(0).max(100).nullable().optional(),
  scoreCapReason: z.string().nullable().optional(),
  /** Best-fitting JD track that was scored, when the JD offers several. */
  selectedTrack: z.string().nullable().optional(),
  evaluatedTracks: z.array(z.string()).optional(),
  /** Primary model that was unavailable when a weaker fallback model produced the assessment. */
  fallbackFromModel: z.string().nullable().optional(),
});
export type CompatibilityScoringMeta = z.infer<typeof CompatibilityScoringMetaSchema>;

export const CompatibilityReportSchema = z.object({
  schemaVersion: z.literal(CAREER_AI_SCHEMA_VERSION),
  executiveSummary: ExecutiveSummarySchema,
  overallScore: z.object({
    score: z.number().int().min(0).max(100),
    explanation: z.string(),
  }),
  categoryScores: z.array(CategoryScoreItemSchema),
  matchedRequirements: z.array(
    z.object({
      reqId: z.string(),
      statement: z.string(),
      evidenceIds: z.array(z.string()),
    }),
  ),
  partialMatches: z.array(
    z.object({
      reqId: z.string(),
      statement: z.string(),
      partialReason: z.string().nullable(),
      missingAspect: z.string().nullable(),
    }),
  ),
  missingRequirements: z.array(
    z.object({
      reqId: z.string(),
      statement: z.string(),
      matchStatus: z.enum(['NOT_EVIDENCED', 'NOT_MET']),
      importance: JdRequirementImportanceSchema,
      gapNote: z.string().nullable(),
    }),
  ),
  experienceGapAnalysis: ExperienceGapAnalysisSchema,
  technicalSkillsGapAnalysis: TechnicalSkillsGapAnalysisSchema,
  projectRelevanceAnalysis: ProjectRelevanceAnalysisSchema,
  educationCertificationMatch: EducationCertificationMatchSchema,
  languageSoftSkillsAssessment: LanguageSoftSkillsAssessmentSchema,
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  improvementRecommendations: z.array(z.string()),
  skillDevelopmentRoadmap: z.array(SkillRoadmapItemSchema),
  applicationRecommendations: ApplicationRecommendationsSchema,
  evidenceMap: z.array(EvidenceItemSchema),
  insufficientDataWarnings: z.object({
    confidenceLevel: AnalysisConfidenceSchema,
    warnings: z.array(z.string()),
  }),
  /** Optional for legacy reports persisted before scoring engine 2.0.0. */
  requirementResults: z.array(RequirementResultSchema).optional(),
  scoringMeta: CompatibilityScoringMetaSchema.optional(),
});
export type CompatibilityReport = z.infer<typeof CompatibilityReportSchema>;

export const AnalyzeJdBodySchema = z.object({
  forceReanalyze: z.boolean().optional().default(false),
});
export type AnalyzeJdBody = z.infer<typeof AnalyzeJdBodySchema>;

export const AnalysisIdParamSchema = z.object({
  analysisId: z.string().uuid(),
});
export type AnalysisIdParam = z.infer<typeof AnalysisIdParamSchema>;

export const AnalyzeProgressStageValues = [
  'structuring',
  'evaluating',
  'scoring',
  'done',
  'error',
] as const;
export const AnalyzeProgressStageSchema = z.enum(AnalyzeProgressStageValues);
export type AnalyzeProgressStage = z.infer<typeof AnalyzeProgressStageSchema>;

export const AnalyzeProgressEventSchema = z.object({
  stage: z.enum(['structuring', 'evaluating', 'scoring']),
  message: z.string(),
});
export type AnalyzeProgressEvent = z.infer<typeof AnalyzeProgressEventSchema>;

export const CompatibilityAnalysisSummaryDtoSchema = z.object({
  id: z.string().uuid(),
  jobDescriptionId: z.string().uuid(),
  overallScore: z.number().int().min(0).max(100),
  confidenceLevel: AnalysisConfidenceSchema,
  schemaVersion: z.string(),
  provider: z.string(),
  model: z.string(),
  promptVersion: z.string(),
  scoringEngineVersion: z.string().nullable(),
  structuredJdHash: z.string().nullable(),
  runNumber: z.number().int().min(1).optional(),
  isProfileStale: z.boolean().optional(),
  inputTokens: z.number().int(),
  outputTokens: z.number().int(),
  latencyMs: z.number().int(),
  estimatedCostUsd: z.number().nullable(),
  createdAt: z.string(),
});
export type CompatibilityAnalysisSummaryDto = z.infer<typeof CompatibilityAnalysisSummaryDtoSchema>;

export const CompatibilityAnalysisDtoSchema = CompatibilityAnalysisSummaryDtoSchema.extend({
  categoryScoresJson: z.array(CategoryScoreItemSchema),
  reportJson: CompatibilityReportSchema,
  profileSnapshotJson: z.record(z.string(), z.unknown()),
  profileSnapshotHash: z.string(),
  jdContentHash: z.string(),
});
export type CompatibilityAnalysisDto = z.infer<typeof CompatibilityAnalysisDtoSchema>;

// ---------------------------------------------------------------------------
// Tailored CV Contracts
// ---------------------------------------------------------------------------

export const CvHeaderLinkSchema = z.object({
  label: z.string().min(1),
  url: optionalHttpUrl,
});

/** Which recorded portfolio statements a generated bullet is based on. */
export const CvBulletSourceSchema = z.object({
  sourceId: z.string(),
  bullet: z.string(),
  facts: z.array(z.string()),
});
export type CvBulletSource = z.infer<typeof CvBulletSourceSchema>;

export const CvTailoringMetaSchema = z.object({
  strategyNotes: z.array(z.string()),
  targetedKeywords: z.array(z.string()),
  warnings: z.array(z.string()),
  draftItemsIncluded: z.number().int().min(0),
  /** Absent on versions generated before prompt `v2.0.0`. */
  bulletSources: z.array(CvBulletSourceSchema).optional(),
  profileSnapshotHash: z.string().optional(),
});
export type CvTailoringMeta = z.infer<typeof CvTailoringMetaSchema>;

export const CvContentSchema = z.object({
  schemaVersion: z.literal(CAREER_AI_SCHEMA_VERSION),
  header: z.object({
    fullName: z.string().min(1),
    headline: z.string().min(1),
    email: z.string().nullable(),
    location: z.string().nullable(),
    links: z.array(CvHeaderLinkSchema),
  }),
  summary: z.string().min(1),
  skills: z.array(
    z.object({
      category: z.string().min(1),
      items: z.array(
        z.object({
          sourceId: z.string().min(1),
          name: z.string().min(1),
          proficiency: SkillProficiencySchema,
        }),
      ),
    }),
  ),
  experiences: z.array(
    z.object({
      sourceId: z.string().min(1),
      company: z.string().min(1),
      role: z.string().min(1),
      period: z.string().min(1),
      location: z.string().nullable(),
      tailoredBullets: z.array(z.string()),
      included: z.boolean(),
    }),
  ),
  projects: z.array(
    z.object({
      sourceId: z.string().min(1),
      title: z.string().min(1),
      role: z.string().nullable(),
      techStack: z.array(z.string()),
      url: optionalHttpUrl.nullable(),
      tailoredBullets: z.array(z.string()),
      included: z.boolean(),
    }),
  ),
  education: z.array(
    z.object({
      sourceId: z.string().min(1),
      institution: z.string().min(1),
      degree: z.string().min(1),
      fieldOfStudy: z.string().nullable(),
      period: z.string().min(1),
      highlights: z.array(z.string()),
      included: z.boolean(),
    }),
  ),
  certifications: z.array(
    z.object({
      sourceId: z.string().min(1),
      name: z.string().min(1),
      issuer: z.string().min(1),
      date: z.string().min(1),
      included: z.boolean(),
    }),
  ),
  languages: z.array(
    z.object({
      name: z.string().min(1),
      level: z.string().nullable(),
    }),
  ),
  groundedSourceIds: z.array(z.string()),
  tailoringMeta: CvTailoringMetaSchema.optional(),
});
export type CvContent = z.infer<typeof CvContentSchema>;

export const GenerateCvBodySchema = z.object({
  compatibilityAnalysisId: z.string().uuid().optional(),
  templateId: CvTemplateIdSchema.optional().default('classic-ats'),
  title: z.string().trim().min(1).max(200).optional(),
});
export type GenerateCvBody = z.infer<typeof GenerateCvBodySchema>;

export const UpdateCvBodySchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  templateId: CvTemplateIdSchema.optional(),
  contentJson: CvContentSchema.optional(),
});
export type UpdateCvBody = z.infer<typeof UpdateCvBodySchema>;

export const ExportCvEventBodySchema = z.object({
  format: CvExportFormatSchema,
});
export type ExportCvEventBody = z.infer<typeof ExportCvEventBodySchema>;

export const CvVersionIdParamSchema = z.object({
  versionId: z.string().uuid(),
});
export type CvVersionIdParam = z.infer<typeof CvVersionIdParamSchema>;

export const ExportCvEventResultDtoSchema = z.object({
  lastExportedAt: z.string(),
  /** Deterministic Markdown rendering; present only for `MARKDOWN` exports. */
  markdown: z.string().optional(),
});
export type ExportCvEventResultDto = z.infer<typeof ExportCvEventResultDtoSchema>;

export const TailoredCvSummaryDtoSchema = z.object({
  id: z.string().uuid(),
  jobDescriptionId: z.string().uuid(),
  compatibilityAnalysisId: z.string().uuid().nullable(),
  versionNumber: z.number().int().min(1),
  title: z.string(),
  templateId: CvTemplateIdSchema,
  schemaVersion: z.string(),
  lastExportedAt: z.string().nullable(),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  promptVersion: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type TailoredCvSummaryDto = z.infer<typeof TailoredCvSummaryDtoSchema>;

export const TailoredCvDtoSchema = TailoredCvSummaryDtoSchema.extend({
  contentJson: CvContentSchema,
  inputTokens: z.number().int().nullable(),
  outputTokens: z.number().int().nullable(),
  latencyMs: z.number().int().nullable(),
  estimatedCostUsd: z.number().nullable(),
});
export type TailoredCvDto = z.infer<typeof TailoredCvDtoSchema>;

// ---------------------------------------------------------------------------
// Pre-Compiled AI Profile Digest Contracts (DEC-053)
// ---------------------------------------------------------------------------

export const ProfileAiDigestProjectItemSchema = z.object({
  sourceId: z.string().min(1),
  keyFacts: z.array(z.string().min(1)).max(8),
});
export type ProfileAiDigestProjectItem = z.infer<
  typeof ProfileAiDigestProjectItemSchema
>;

export const ProfileAiDigestContentSchema = z.object({
  schemaVersion: z.literal(CAREER_AI_SCHEMA_VERSION),
  bioFacts: z.array(z.string().min(1)).max(8),
  projectDigests: z.array(ProfileAiDigestProjectItemSchema),
  coreDomains: z.array(z.string().min(1)).max(10),
});
export type ProfileAiDigestContent = z.infer<typeof ProfileAiDigestContentSchema>;

export const ProfileAiDigestDtoSchema = z.object({
  id: z.string().uuid(),
  profileSnapshotHash: z.string(),
  digestSchemaVersion: z.string(),
  promptVersion: z.string(),
  estimatedTokens: z.number().int().min(0),
  provider: z.string(),
  model: z.string(),
  inputTokens: z.number().int().min(0),
  outputTokens: z.number().int().min(0),
  latencyMs: z.number().int().min(0),
  estimatedCostUsd: z.number().nullable(),
  updatedAt: z.string(),
  digestJson: ProfileAiDigestContentSchema,
});
export type ProfileAiDigestDto = z.infer<typeof ProfileAiDigestDtoSchema>;

export const ProfileDigestStatusValues = ['FRESH', 'STALE', 'MISSING'] as const;
export const ProfileDigestStatusSchema = z.enum(ProfileDigestStatusValues);
export type ProfileDigestStatus = z.infer<typeof ProfileDigestStatusSchema>;

export const ProfileAiDigestStatusDtoSchema = z.object({
  status: ProfileDigestStatusSchema,
  currentSnapshotHash: z.string(),
  currentRawTokensEstimate: z.number().int().min(0),
  compactFallbackTokensEstimate: z.number().int().min(0),
  digest: ProfileAiDigestDtoSchema.nullable(),
});
export type ProfileAiDigestStatusDto = z.infer<typeof ProfileAiDigestStatusDtoSchema>;

// ---------------------------------------------------------------------------
// External AI Context Handoff & Fact-Firewall CV YAML Contracts (DEC-063)
// ---------------------------------------------------------------------------

export const ProfileContextModeValues = ['digest', 'full'] as const;
export const ProfileContextModeSchema = z.enum(ProfileContextModeValues);
export type ProfileContextMode = z.infer<typeof ProfileContextModeSchema>;

const booleanQueryFlag = z.preprocess((value) => {
  if (value === undefined || value === '') return false;
  if (value === true || value === 'true' || value === '1') return true;
  if (value === false || value === 'false' || value === '0') return false;
  return value;
}, z.boolean());

export const ProfileContextQuerySchema = z.object({
  redactPii: booleanQueryFlag,
});
export type ProfileContextQuery = z.infer<typeof ProfileContextQuerySchema>;

export const ProfileContextExportDtoSchema = z.object({
  snapshotHash: z.string(),
  digestStatus: ProfileDigestStatusSchema,
  hasDigest: z.boolean(),
  digestMarkdown: z.string(),
  fullMarkdown: z.string(),
  digestTokensEstimate: z.number().int().min(0),
  fullTokensEstimate: z.number().int().min(0),
  redactedPii: z.boolean(),
  generatedAt: z.string(),
});
export type ProfileContextExportDto = z.infer<typeof ProfileContextExportDtoSchema>;

export const CvEditableYamlSkillGroupSchema = z
  .object({
    category: z.string().trim().min(1).max(100),
    items: z.array(z.string().trim().min(1).max(120)),
  })
  .strict();

export const CvEditableYamlExperienceSchema = z
  .object({
    key: z.string().trim().min(1),
    label: z.string().optional(),
    included: z.boolean().optional(),
    tailoredBullets: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();

export const CvEditableYamlProjectSchema = z
  .object({
    key: z.string().trim().min(1),
    label: z.string().optional(),
    included: z.boolean().optional(),
    tailoredBullets: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();

export const CvEditableYamlEducationSchema = z
  .object({
    key: z.string().trim().min(1),
    label: z.string().optional(),
    included: z.boolean().optional(),
    highlights: z.array(z.string().trim().min(1)).optional(),
  })
  .strict();

export const CvEditableYamlCertificationSchema = z
  .object({
    key: z.string().trim().min(1),
    label: z.string().optional(),
    included: z.boolean().optional(),
  })
  .strict();

export const CvEditableYamlLanguageSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    level: z.string().trim().max(120).nullable().optional(),
  })
  .strict();

export const CvEditableYamlPatchSchema = z
  .object({
    headline: z.string().trim().min(1).max(200).optional(),
    summary: z.string().trim().min(1).max(2500).optional(),
    skills: z.array(CvEditableYamlSkillGroupSchema).optional(),
    experiences: z.array(CvEditableYamlExperienceSchema).optional(),
    projects: z.array(CvEditableYamlProjectSchema).optional(),
    education: z.array(CvEditableYamlEducationSchema).optional(),
    certifications: z.array(CvEditableYamlCertificationSchema).optional(),
    languages: z.array(CvEditableYamlLanguageSchema).optional(),
  })
  .strict();
export type CvEditableYamlPatch = z.infer<typeof CvEditableYamlPatchSchema>;


export const RefreshProfileDigestBodySchema = z.object({
  force: z.boolean().optional().default(false),
});
export type RefreshProfileDigestBody = z.infer<typeof RefreshProfileDigestBodySchema>;
