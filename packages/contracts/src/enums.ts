import { z } from 'zod';

export const UserRoleValues = ['OWNER', 'USER'] as const;
export const UserRoleSchema = z.enum(UserRoleValues);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const ContentStatusValues = ['DRAFT', 'PUBLISHED'] as const;
export const ContentStatusSchema = z.enum(ContentStatusValues);
export type ContentStatus = z.infer<typeof ContentStatusSchema>;

export const JournalPostKindValues = ['ARTICLE', 'PRINCIPLE'] as const;
export const JournalPostKindSchema = z.enum(JournalPostKindValues);
export type JournalPostKind = z.infer<typeof JournalPostKindSchema>;

export const SkillProficiencyValues = ['CORE', 'PROFICIENT', 'EXPLORING'] as const;
export const SkillProficiencySchema = z.enum(SkillProficiencyValues);
export type SkillProficiency = z.infer<typeof SkillProficiencySchema>;

export const MediaPurposeValues = [
  'AVATAR',
  'PROJECT_THUMBNAIL',
  'PROJECT_GALLERY',
  'VIDEO_THUMBNAIL',
  'CERTIFICATION_IMAGE',
  'EDUCATION_LOGO',
  'JOURNAL_COVER',
] as const;
export const MediaPurposeSchema = z.enum(MediaPurposeValues);
export type MediaPurpose = z.infer<typeof MediaPurposeSchema>;

export const MediaStatusValues = ['PENDING', 'ATTACHED'] as const;
export const MediaStatusSchema = z.enum(MediaStatusValues);
export type MediaStatus = z.infer<typeof MediaStatusSchema>;

export const JdSourceTypeValues = ['PASTE', 'PDF', 'URL'] as const;
export const JdSourceTypeSchema = z.enum(JdSourceTypeValues);
export type JdSourceType = z.infer<typeof JdSourceTypeSchema>;

export const JdProcessingStatusValues = [
  'PENDING',
  'PROCESSING',
  'NEEDS_REVIEW',
  'READY',
  'FAILED',
] as const;
export const JdProcessingStatusSchema = z.enum(JdProcessingStatusValues);
export type JdProcessingStatus = z.infer<typeof JdProcessingStatusSchema>;

export const EmploymentTypeValues = [
  'FULL_TIME',
  'PART_TIME',
  'CONTRACT',
  'FREELANCE',
  'INTERNSHIP',
] as const;
export const EmploymentTypeSchema = z.enum(EmploymentTypeValues);
export type EmploymentType = z.infer<typeof EmploymentTypeSchema>;

export const ProjectContextValues = ['PERSONAL', 'ACADEMIC', 'WORK', 'FREELANCE'] as const;
export const ProjectContextSchema = z.enum(ProjectContextValues);
export type ProjectContext = z.infer<typeof ProjectContextSchema>;

export const AnalysisConfidenceValues = ['HIGH', 'MEDIUM', 'LOW'] as const;
export const AnalysisConfidenceSchema = z.enum(AnalysisConfidenceValues);
export type AnalysisConfidence = z.infer<typeof AnalysisConfidenceSchema>;

export const PortfolioEntityTypeValues = [
  'PROFILE',
  'SKILL',
  'WORK_EXPERIENCE',
  'PROJECT',
  'EDUCATION',
  'CERTIFICATION',
  'JOURNAL_PROFILE',
  'JOURNAL_POST',
] as const;
export const PortfolioEntityTypeSchema = z.enum(PortfolioEntityTypeValues);
export type PortfolioEntityType = z.infer<typeof PortfolioEntityTypeSchema>;

export const PortfolioRevisionActionValues = [
  'CREATED',
  'UPDATED',
  'PUBLISHED',
  'UNPUBLISHED',
  'PROFICIENCY_CHANGED',
  'DELETED',
] as const;
export const PortfolioRevisionActionSchema = z.enum(PortfolioRevisionActionValues);
export type PortfolioRevisionAction = z.infer<typeof PortfolioRevisionActionSchema>;

export const PortfolioAssessmentStatusValues = [
  'QUEUED',
  'RUNNING',
  'READY',
  'FAILED',
] as const;
export const PortfolioAssessmentStatusSchema = z.enum(PortfolioAssessmentStatusValues);
export type PortfolioAssessmentStatus = z.infer<typeof PortfolioAssessmentStatusSchema>;
