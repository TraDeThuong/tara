import { z } from 'zod';
import {
  AnalysisConfidenceSchema,
  PortfolioAssessmentStatusSchema,
  PortfolioEntityTypeSchema,
  PortfolioRevisionActionSchema,
  ProjectContextSchema,
  SkillProficiencySchema,
} from './enums.js';

export const INSIGHTS_SCHEMA_VERSION = '1.0.0' as const;
export const INSIGHTS_SCORING_ENGINE_VERSION = '2.1.0' as const;

export const INSIGHTS_BLENDING_WEIGHTS = {
  deterministic: 0.4,
  aiReadiness: 0.6,
} as const;

export const INSIGHTS_PILLAR_WEIGHTS = {
  SKILLS: 0.2,
  EXPERIENCE: 0.25,
  PROJECTS: 0.3,
  CREDENTIALS: 0.1,
  JOURNAL: 0.15,
} as const;

// ---------------------------------------------------------------------------
// Domain Enums & Value Sets
// ---------------------------------------------------------------------------

export const InsightsEvidenceSourceTypeValues = [
  'PROFILE',
  'SKILL',
  'EXPERIENCE',
  'PROJECT',
  'EDUCATION',
  'CERTIFICATION',
  'JOURNAL_PROFILE',
  'JOURNAL_POST',
] as const;
export const InsightsEvidenceSourceTypeSchema = z.enum(InsightsEvidenceSourceTypeValues);
export type InsightsEvidenceSourceType = z.infer<typeof InsightsEvidenceSourceTypeSchema>;

export const InsightsSyncStateValues = [
  'UP_TO_DATE',
  'QUEUED',
  'RUNNING',
  'OUTDATED',
  'FAILED',
  'EMPTY',
] as const;
export const InsightsSyncStateSchema = z.enum(InsightsSyncStateValues);
export type InsightsSyncState = z.infer<typeof InsightsSyncStateSchema>;

export const InsightsTriggerSourceValues = ['AUTO_PUBLISH', 'MANUAL'] as const;
export const InsightsTriggerSourceSchema = z.enum(InsightsTriggerSourceValues);
export type InsightsTriggerSource = z.infer<typeof InsightsTriggerSourceSchema>;

export const InsightsSeverityValues = ['HIGH', 'MEDIUM', 'LOW'] as const;
export const InsightsSeveritySchema = z.enum(InsightsSeverityValues);
export type InsightsSeverity = z.infer<typeof InsightsSeveritySchema>;

export const InsightsPillarValues = [
  'SKILLS',
  'EXPERIENCE',
  'PROJECTS',
  'CREDENTIALS',
  'JOURNAL',
] as const;
export const InsightsPillarSchema = z.enum(InsightsPillarValues);
export type InsightsPillar = z.infer<typeof InsightsPillarSchema>;

export const InsightsActionCategoryValues = [
  'QUICK_WIN',
  'PROOF_BUILDING',
  'SKILL_GROWTH',
  'THOUGHT_LEADERSHIP',
] as const;
export const InsightsActionCategorySchema = z.enum(InsightsActionCategoryValues);
export type InsightsActionCategory = z.infer<typeof InsightsActionCategorySchema>;

export const InsightsCredentialAlertStatusValues = ['EXPIRED', 'EXPIRING_SOON'] as const;
export const InsightsCredentialAlertStatusSchema = z.enum(
  InsightsCredentialAlertStatusValues,
);
export type InsightsCredentialAlertStatus = z.infer<
  typeof InsightsCredentialAlertStatusSchema
>;

export const InsightsSeniorityTierValues = [
  'Intern',
  'Fresher',
  'Junior',
  'Mid-Level',
  'Senior',
  'Staff+',
] as const;
export const InsightsSeniorityTierSchema = z.enum(InsightsSeniorityTierValues);
export type InsightsSeniorityTier = z.infer<typeof InsightsSeniorityTierSchema>;

// ---------------------------------------------------------------------------
// Evidence Lookup & Inventory
// ---------------------------------------------------------------------------

export const InsightsEvidenceRefSchema = z.object({
  sourceType: InsightsEvidenceSourceTypeSchema,
  sourceId: z.string().uuid(),
  label: z.string(),
  sublabel: z.string().nullable(),
});
export type InsightsEvidenceRef = z.infer<typeof InsightsEvidenceRefSchema>;

export const InsightsInventorySchema = z.object({
  hasProfile: z.boolean(),
  skills: z.number().int().nonnegative(),
  coreStack: z.number().int().nonnegative(),
  experiences: z.number().int().nonnegative(),
  projects: z.number().int().nonnegative(),
  education: z.number().int().nonnegative(),
  certifications: z.number().int().nonnegative(),
  hasJournalProfile: z.boolean(),
  journalPosts: z.number().int().nonnegative(),
});
export type InsightsInventory = z.infer<typeof InsightsInventorySchema>;

// ---------------------------------------------------------------------------
// Tier 1: Deterministic Published Analytics (0-token, real-time)
// ---------------------------------------------------------------------------

export const InsightsScoreSliceSchema = z.object({
  score: z.number().int().min(0),
  maxScore: z.number().int().positive(),
});
export type InsightsScoreSlice = z.infer<typeof InsightsScoreSliceSchema>;

export const InsightsMatchedSourceRefSchema = z.object({
  sourceType: z.enum(['EXPERIENCE', 'PROJECT']),
  sourceId: z.string().uuid(),
  title: z.string(),
});
export type InsightsMatchedSourceRef = z.infer<typeof InsightsMatchedSourceRefSchema>;

export const InsightsSkillCategoryStatSchema = z.object({
  category: z.string(),
  total: z.number().int().nonnegative(),
  coreCount: z.number().int().nonnegative(),
  proficientCount: z.number().int().nonnegative(),
  exploringCount: z.number().int().nonnegative(),
  provenCount: z.number().int().nonnegative(),
});
export type InsightsSkillCategoryStat = z.infer<typeof InsightsSkillCategoryStatSchema>;

export const InsightsCoreStackItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  category: z.string(),
  proficiency: SkillProficiencySchema,
  proofCount: z.number().int().nonnegative(),
});
export type InsightsCoreStackItem = z.infer<typeof InsightsCoreStackItemSchema>;

export const InsightsProvenSkillItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  category: z.string(),
  proficiency: SkillProficiencySchema,
  proofCount: z.number().int().positive(),
  matchedSources: z.array(InsightsMatchedSourceRefSchema),
});
export type InsightsProvenSkillItem = z.infer<typeof InsightsProvenSkillItemSchema>;

export const InsightsUnprovenSkillItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  category: z.string(),
  proficiency: SkillProficiencySchema,
});
export type InsightsUnprovenSkillItem = z.infer<typeof InsightsUnprovenSkillItemSchema>;

export const InsightsUnlistedTechItemSchema = z.object({
  name: z.string(),
  count: z.number().int().positive(),
  matchedSources: z.array(InsightsMatchedSourceRefSchema),
});
export type InsightsUnlistedTechItem = z.infer<typeof InsightsUnlistedTechItemSchema>;

export const InsightsSkillMatrixSchema = z.object({
  byCategory: z.array(InsightsSkillCategoryStatSchema),
  byProficiency: z.object({
    core: z.number().int().nonnegative(),
    proficient: z.number().int().nonnegative(),
    exploring: z.number().int().nonnegative(),
  }),
  coreStack: z.array(InsightsCoreStackItemSchema),
  provenSkills: z.array(InsightsProvenSkillItemSchema),
  unprovenSkills: z.array(InsightsUnprovenSkillItemSchema),
  unlistedTech: z.array(InsightsUnlistedTechItemSchema),
  evidenceCoveragePercent: z.number().int().min(0).max(100),
});
export type InsightsSkillMatrix = z.infer<typeof InsightsSkillMatrixSchema>;

export const InsightsExperienceDepthSchema = z.object({
  totalRoles: z.number().int().nonnegative(),
  currentRoles: z.number().int().nonnegative(),
  totalExperienceMonths: z.number().int().nonnegative(),
  nonInternExperienceMonths: z.number().int().nonnegative().optional(),
  internExperienceMonths: z.number().int().nonnegative().optional(),
  internRoles: z.number().int().nonnegative().optional(),
  totalAchievements: z.number().int().nonnegative(),
  quantifiedAchievementsCount: z.number().int().nonnegative(),
  quantifiedRatioPercent: z.number().int().min(0).max(100),
});
export type InsightsExperienceDepth = z.infer<typeof InsightsExperienceDepthSchema>;

export const InsightsProjectDepthSchema = z.object({
  totalProjects: z.number().int().nonnegative(),
  featuredCount: z.number().int().nonnegative(),
  teamCount: z.number().int().nonnegative(),
  soloCount: z.number().int().nonnegative(),
  byContext: z.object({
    PERSONAL: z.number().int().nonnegative(),
    ACADEMIC: z.number().int().nonnegative(),
    WORK: z.number().int().nonnegative(),
    FREELANCE: z.number().int().nonnegative(),
  }),
  withLiveUrl: z.number().int().nonnegative(),
  withRepoUrl: z.number().int().nonnegative(),
  withVideo: z.number().int().nonnegative(),
  withContributions: z.number().int().nonnegative(),
  withTimeline: z.number().int().nonnegative(),
  detailedCaseStudyCount: z.number().int().nonnegative(),
});
export type InsightsProjectDepth = z.infer<typeof InsightsProjectDepthSchema>;

export const InsightsCredentialAlertSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  status: InsightsCredentialAlertStatusSchema,
  expiryDate: z.string(),
});
export type InsightsCredentialAlert = z.infer<typeof InsightsCredentialAlertSchema>;

export const InsightsCredentialsHealthSchema = z.object({
  educationCount: z.number().int().nonnegative(),
  activeEducationCount: z.number().int().nonnegative(),
  certificationCount: z.number().int().nonnegative(),
  validCerts: z.number().int().nonnegative(),
  expiringSoonCerts: z.number().int().nonnegative(),
  expiredCerts: z.number().int().nonnegative(),
  verifiedUrlCerts: z.number().int().nonnegative(),
  withImageCerts: z.number().int().nonnegative(),
  alerts: z.array(InsightsCredentialAlertSchema),
});
export type InsightsCredentialsHealth = z.infer<typeof InsightsCredentialsHealthSchema>;

export const InsightsJournalMetricsSchema = z.object({
  hasPublishedProfile: z.boolean(),
  valuesCount: z.number().int().nonnegative(),
  horizonsCount: z.number().int().nonnegative(),
  totalPosts: z.number().int().nonnegative(),
  articleCount: z.number().int().nonnegative().optional(),
  principlePostCount: z.number().int().nonnegative().optional(),
  evidenceBackedPostsCount: z.number().int().nonnegative().optional(),
  featuredPosts: z.number().int().nonnegative(),
  totalReadingMinutes: z.number().int().nonnegative(),
  daysSinceLastPost: z.number().int().nonnegative().nullable(),
  byCategory: z.array(
    z.object({
      category: z.string(),
      count: z.number().int().positive(),
    }),
  ),
});
export type InsightsJournalMetrics = z.infer<typeof InsightsJournalMetricsSchema>;

export const InsightsAuditChecklistItemSchema = z.object({
  id: z.string(),
  severity: InsightsSeveritySchema,
  area: z.enum(['PROFILE', 'SKILLS', 'EXPERIENCE', 'PROJECTS', 'CREDENTIALS', 'JOURNAL']),
  title: z.string(),
  detail: z.string(),
  fixPath: z.string(),
});
export type InsightsAuditChecklistItem = z.infer<typeof InsightsAuditChecklistItemSchema>;

export const InsightsRecentGrowthEventSchema = z.object({
  id: z.string().uuid(),
  entityType: PortfolioEntityTypeSchema,
  action: PortfolioRevisionActionSchema,
  summary: z.string(),
  createdAt: z.string(),
});
export type InsightsRecentGrowthEvent = z.infer<typeof InsightsRecentGrowthEventSchema>;

export const InsightsCareerAiCrossSignalsSchema = z.object({
  analyzedJdCount: z.number().int().nonnegative(),
  averageJdScore: z.number().int().min(0).max(100).nullable(),
  topRecurringGaps: z.array(
    z.object({
      label: z.string(),
      count: z.number().int().positive(),
    }),
  ),
});
export type InsightsCareerAiCrossSignals = z.infer<
  typeof InsightsCareerAiCrossSignalsSchema
>;

export const PortfolioInsightsDeterministicSchema = z.object({
  schemaVersion: z.string(),
  scoringEngineVersion: z.string().optional(),
  publishedSnapshotHash: z.string(),
  computedAt: z.string(),
  inventory: InsightsInventorySchema,
  completenessScore: z.number().int().min(0).max(100),
  completenessBreakdown: z.object({
    profile: InsightsScoreSliceSchema,
    skills: InsightsScoreSliceSchema,
    experienceProjects: InsightsScoreSliceSchema,
    credentials: InsightsScoreSliceSchema,
    journal: InsightsScoreSliceSchema,
  }),
  skillMatrix: InsightsSkillMatrixSchema,
  experienceDepth: InsightsExperienceDepthSchema,
  projectDepth: InsightsProjectDepthSchema,
  credentialsHealth: InsightsCredentialsHealthSchema,
  journalMetrics: InsightsJournalMetricsSchema,
  auditChecklist: z.array(InsightsAuditChecklistItemSchema),
  recentGrowthEvents: z.array(InsightsRecentGrowthEventSchema),
  careerAiCrossSignals: InsightsCareerAiCrossSignalsSchema,
});
export type PortfolioInsightsDeterministic = z.infer<
  typeof PortfolioInsightsDeterministicSchema
>;

// ---------------------------------------------------------------------------
// Tier 2: AI Portfolio Self-Assessment (Strict JSON Schema safe)
// ---------------------------------------------------------------------------

export const InsightsRecruiterPositioningSchema = z.object({
  inferredRole: z.string().min(1),
  perceivedSeniority: z.string().min(1),
  confidence: AnalysisConfidenceSchema,
  coreDomains: z.array(z.string()),
  recruiterSummary30s: z.string().min(1),
  brandConsistencyScore: z.number().int().min(0).max(100),
  brandConsistencyVerdict: z.string().min(1),
});

export const LlmInsightsRecruiterPositioningSchema = z.object({
  inferredRole: z.string().min(1),
  perceivedSeniority: InsightsSeniorityTierSchema,
  confidence: AnalysisConfidenceSchema,
  coreDomains: z.array(z.string()),
  recruiterSummary30s: z.string().min(1),
  brandConsistencyScore: z.number().int().min(0).max(100),
  brandConsistencyVerdict: z.string().min(1),
});

export const InsightsPillarAssessmentSchema = z.object({
  pillar: InsightsPillarSchema,
  score: z.number().int().min(0).max(100),
  headline: z.string().min(1),
  summary: z.string().min(1),
  evidenceIds: z.array(z.string()),
});

export const InsightsStrengthItemSchema = z.object({
  title: z.string().min(1),
  detail: z.string().min(1),
  evidenceIds: z.array(z.string()),
});

export const InsightsWeaknessItemSchema = z.object({
  title: z.string().min(1),
  severity: InsightsSeveritySchema,
  detail: z.string().min(1),
  evidenceIds: z.array(z.string()),
});

export const InsightsPriorityActionSchema = z.object({
  priority: InsightsSeveritySchema,
  category: InsightsActionCategorySchema,
  title: z.string().min(1),
  rationale: z.string().min(1),
  expectedImpact: z.string().min(1),
  targetPath: z.string().min(1),
});

/**
 * Strict LLM output schema (no optional/default properties, no overall aiReadinessScore
 * or duplicate journal score — backend computes those deterministically from pillars).
 */
export const LlmPortfolioAssessmentDraftSchema = z.object({
  schemaVersion: z.string(),
  recruiterPositioning: LlmInsightsRecruiterPositioningSchema,
  pillarAssessments: z.array(InsightsPillarAssessmentSchema),
  strengths: z.array(InsightsStrengthItemSchema),
  weaknessesAndGaps: z.array(InsightsWeaknessItemSchema),
  journalThoughtLeadership: z.object({
    summary: z.string().min(1),
    alignmentWithPortfolio: z.string().min(1),
    suggestedTopics: z.array(z.string()),
  }),
  priorityActionPlan: z.array(InsightsPriorityActionSchema),
});
export type LlmPortfolioAssessmentDraft = z.infer<
  typeof LlmPortfolioAssessmentDraftSchema
>;

export const InsightsCappedPillarSchema = z.object({
  pillar: InsightsPillarSchema,
  rawScore: z.number().int().min(0).max(100),
  cappedScore: z.number().int().min(0).max(100),
  reason: z.string().min(1),
});
export type InsightsCappedPillar = z.infer<typeof InsightsCappedPillarSchema>;

export const InsightsSeniorityCalibrationSchema = z.object({
  rawSeniority: z.string().min(1),
  finalSeniority: InsightsSeniorityTierSchema,
  wasCapped: z.boolean(),
  reason: z.string().nullable(),
});
export type InsightsSeniorityCalibration = z.infer<
  typeof InsightsSeniorityCalibrationSchema
>;

export const InsightsScoringMetaSchema = z.object({
  scoringEngineVersion: z.string(),
  pillarWeights: z.object({
    SKILLS: z.number(),
    EXPERIENCE: z.number(),
    PROJECTS: z.number(),
    CREDENTIALS: z.number(),
    JOURNAL: z.number(),
  }),
  blendingWeights: z.object({
    deterministic: z.number(),
    aiReadiness: z.number(),
  }),
  cappedPillars: z.array(InsightsCappedPillarSchema),
  missingPillarsFilled: z.array(InsightsPillarSchema),
  ungroundedPillars: z.array(InsightsPillarSchema),
  seniorityCalibration: InsightsSeniorityCalibrationSchema.optional(),
});
export type InsightsScoringMeta = z.infer<typeof InsightsScoringMetaSchema>;

export const PortfolioAssessmentAiReportSchema = z.object({
  schemaVersion: z.string(),
  aiReadinessScore: z.number().int().min(0).max(100),
  recruiterPositioning: InsightsRecruiterPositioningSchema,
  pillarAssessments: z.array(InsightsPillarAssessmentSchema),
  strengths: z.array(InsightsStrengthItemSchema),
  weaknessesAndGaps: z.array(InsightsWeaknessItemSchema),
  journalThoughtLeadership: z.object({
    score: z.number().int().min(0).max(100),
    summary: z.string().min(1),
    alignmentWithPortfolio: z.string().min(1),
    suggestedTopics: z.array(z.string()),
  }),
  priorityActionPlan: z.array(InsightsPriorityActionSchema),
  scoringMeta: InsightsScoringMetaSchema.optional(),
});
export type PortfolioAssessmentAiReport = z.infer<
  typeof PortfolioAssessmentAiReportSchema
>;

// ---------------------------------------------------------------------------
// API DTOs, Requests & Streaming Sync Events
// ---------------------------------------------------------------------------

export const PortfolioAssessmentDtoSchema = z.object({
  id: z.string().uuid(),
  publishedSnapshotHash: z.string(),
  schemaVersion: z.string(),
  promptVersion: z.string(),
  status: PortfolioAssessmentStatusSchema,
  triggerSource: InsightsTriggerSourceSchema,
  overallScore: z.number().int().min(0).max(100),
  completenessScore: z.number().int().min(0).max(100),
  aiReadinessScore: z.number().int().min(0).max(100).nullable(),
  deterministicMetrics: PortfolioInsightsDeterministicSchema,
  aiReport: PortfolioAssessmentAiReportSchema.nullable(),
  errorCode: z.string().nullable(),
  errorMessage: z.string().nullable(),
  provider: z.string().nullable(),
  model: z.string().nullable(),
  inputTokens: z.number().int().nonnegative().nullable(),
  outputTokens: z.number().int().nonnegative().nullable(),
  latencyMs: z.number().int().nonnegative().nullable(),
  estimatedCostUsd: z.number().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type PortfolioAssessmentDto = z.infer<typeof PortfolioAssessmentDtoSchema>;

export const PortfolioAssessmentHistoryPointSchema = z.object({
  id: z.string().uuid(),
  status: PortfolioAssessmentStatusSchema,
  triggerSource: InsightsTriggerSourceSchema,
  overallScore: z.number().int().min(0).max(100),
  completenessScore: z.number().int().min(0).max(100),
  aiReadinessScore: z.number().int().min(0).max(100).nullable(),
  publishedSnapshotHash: z.string(),
  inventory: InsightsInventorySchema,
  createdAt: z.string(),
});
export type PortfolioAssessmentHistoryPoint = z.infer<
  typeof PortfolioAssessmentHistoryPointSchema
>;

export const PortfolioInsightsOverviewResponseSchema = z.object({
  syncState: InsightsSyncStateSchema,
  isLlmConfigured: z.boolean(),
  currentSnapshotHash: z.string(),
  deterministic: PortfolioInsightsDeterministicSchema,
  latestReadyAssessment: PortfolioAssessmentDtoSchema.nullable(),
  latestAttempt: PortfolioAssessmentDtoSchema.nullable(),
  history: z.array(PortfolioAssessmentHistoryPointSchema),
  evidenceLookup: z.array(InsightsEvidenceRefSchema),
});
export type PortfolioInsightsOverviewResponse = z.infer<
  typeof PortfolioInsightsOverviewResponseSchema
>;

export const RefreshInsightsBodySchema = z.object({
  force: z.boolean().default(false),
});
export type RefreshInsightsBody = z.infer<typeof RefreshInsightsBodySchema>;

export const InsightsHistoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type InsightsHistoryQuery = z.infer<typeof InsightsHistoryQuerySchema>;

export const AssessmentIdParamSchema = z.object({
  assessmentId: z.string().uuid(),
});
export type AssessmentIdParam = z.infer<typeof AssessmentIdParamSchema>;

export const InsightsSyncEventSchema = z.object({
  syncState: InsightsSyncStateSchema,
  assessmentId: z.string().uuid().nullable(),
  publishedSnapshotHash: z.string(),
  message: z.string(),
  timestamp: z.string(),
});
export type InsightsSyncEvent = z.infer<typeof InsightsSyncEventSchema>;

export type InsightsProjectContext = z.infer<typeof ProjectContextSchema>;
