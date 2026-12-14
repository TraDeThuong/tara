import { z } from 'zod';
import {
  ContentStatusSchema,
  JournalPostKindSchema,
  ProjectContextSchema,
} from './enums.js';
import { IsoDateStringSchema, MediaSummarySchema } from './portfolio.js';

export const JOURNAL_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const JournalSlugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(JOURNAL_SLUG_REGEX, 'Slug must be lowercase kebab-case.'),
});

export const JournalValueLinkedPostSchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  title: z.string(),
  readingTimeMinutes: z.number().int().positive(),
  projectEvidenceCount: z.number().int().nonnegative(),
  experienceEvidenceCount: z.number().int().nonnegative(),
});

export const JournalValueItemSchema = z.object({
  code: z.string().trim().min(1).max(24),
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(400),
  postId: z.uuid().nullable().optional(),
});

export const JournalValueItemDtoSchema = z.object({
  code: z.string(),
  title: z.string(),
  description: z.string(),
  postId: z.uuid().nullable(),
  linkedPost: JournalValueLinkedPostSchema.nullable(),
});

export const LinkedPrincipleContextSchema = z.object({
  code: z.string(),
  title: z.string(),
  description: z.string(),
});

export const JournalHorizonNodeSchema = z.object({
  phase: z.string().trim().min(1).max(40),
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(500),
  focusAreas: z.array(z.string().trim().min(1).max(80)).min(1).max(6),
});

export const JournalProfileDtoSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  headline: z.string(),
  subheadline: z.string().nullable(),
  storyMarkdown: z.string(),
  values: z.array(JournalValueItemDtoSchema),
  futureMarkdown: z.string(),
  horizons: z.array(JournalHorizonNodeSchema),
  isPublished: z.boolean(),
  createdAt: IsoDateStringSchema,
  updatedAt: IsoDateStringSchema,
});

export const UpdateJournalProfileBodySchema = z.object({
  headline: z.string().trim().min(1).max(180),
  subheadline: z.string().trim().max(260).nullable().optional(),
  storyMarkdown: z.string().trim().min(1).max(25000),
  values: z.array(JournalValueItemSchema).min(1).max(6),
  futureMarkdown: z.string().trim().min(1).max(25000),
  horizons: z.array(JournalHorizonNodeSchema).min(2).max(5),
  isPublished: z.boolean(),
});

export const JournalEvidenceInputItemSchema = z.object({
  id: z.uuid(),
  note: z.string().trim().max(300).nullable().optional(),
});

const UniqueEvidenceInputArraySchema = z
  .array(JournalEvidenceInputItemSchema)
  .max(12)
  .refine((items) => new Set(items.map((item) => item.id)).size === items.length, {
    message: 'Duplicate evidence items are not allowed.',
  });

export const JournalProjectEvidenceDtoSchema = z.object({
  projectId: z.uuid(),
  slug: z.string(),
  title: z.string(),
  summary: z.string(),
  role: z.string().nullable(),
  context: ProjectContextSchema,
  organization: z.string().nullable(),
  techStack: z.array(z.string()),
  status: ContentStatusSchema,
  note: z.string().nullable(),
  sortOrder: z.number().int().nonnegative(),
});

export const JournalExperienceEvidenceDtoSchema = z.object({
  workExperienceId: z.uuid(),
  company: z.string(),
  role: z.string(),
  location: z.string().nullable(),
  workMode: z.string().nullable(),
  startDate: IsoDateStringSchema,
  endDate: IsoDateStringSchema.nullable(),
  isCurrent: z.boolean(),
  techStack: z.array(z.string()),
  status: ContentStatusSchema,
  note: z.string().nullable(),
  sortOrder: z.number().int().nonnegative(),
});

export const JournalPostSummaryDtoSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  kind: JournalPostKindSchema,
  title: z.string(),
  slug: z.string(),
  excerpt: z.string(),
  category: z.string(),
  coverImageId: z.uuid().nullable(),
  coverImage: MediaSummarySchema.nullable(),
  readingTimeMinutes: z.number().int().positive(),
  featured: z.boolean(),
  status: ContentStatusSchema,
  projectEvidenceCount: z.number().int().nonnegative(),
  experienceEvidenceCount: z.number().int().nonnegative(),
  publishedAt: IsoDateStringSchema.nullable(),
  createdAt: IsoDateStringSchema,
  updatedAt: IsoDateStringSchema,
});

export const JournalPostDetailDtoSchema = JournalPostSummaryDtoSchema.extend({
  content: z.string(),
  projectEvidences: z.array(JournalProjectEvidenceDtoSchema),
  experienceEvidences: z.array(JournalExperienceEvidenceDtoSchema),
});

const JournalPostBaseFieldsSchema = z.object({
  kind: JournalPostKindSchema,
  title: z.string().trim().min(1).max(180),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(JOURNAL_SLUG_REGEX, 'Slug must be lowercase kebab-case.'),
  excerpt: z.string().trim().min(1).max(420),
  content: z.string().trim().min(1).max(50000),
  category: z.string().trim().min(1).max(60),
  coverImageId: z.uuid().nullable().optional(),
  featured: z.boolean(),
  status: ContentStatusSchema,
  projectEvidences: UniqueEvidenceInputArraySchema,
  experienceEvidences: UniqueEvidenceInputArraySchema,
});

export const CreateJournalPostBodySchema = JournalPostBaseFieldsSchema.extend({
  kind: JournalPostBaseFieldsSchema.shape.kind.default('ARTICLE'),
  featured: JournalPostBaseFieldsSchema.shape.featured.default(false),
  status: JournalPostBaseFieldsSchema.shape.status.default('DRAFT'),
  projectEvidences: UniqueEvidenceInputArraySchema.default([]),
  experienceEvidences: UniqueEvidenceInputArraySchema.default([]),
});

export const UpdateJournalPostBodySchema = JournalPostBaseFieldsSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  {
    message: 'At least one field must be provided.',
  },
);

export const PublicJournalDataSchema = z.object({
  journalProfile: JournalProfileDtoSchema.nullable(),
  posts: z.array(JournalPostSummaryDtoSchema),
});

export const PublicJournalPostDetailDataSchema = z.object({
  post: JournalPostDetailDtoSchema,
  nextPost: JournalPostSummaryDtoSchema.nullable(),
  linkedPrinciple: LinkedPrincipleContextSchema.nullable(),
});

export type JournalSlugParam = z.infer<typeof JournalSlugParamSchema>;
export type JournalValueLinkedPost = z.infer<typeof JournalValueLinkedPostSchema>;
export type JournalValueItem = z.infer<typeof JournalValueItemSchema>;
export type JournalValueItemDto = z.infer<typeof JournalValueItemDtoSchema>;
export type LinkedPrincipleContext = z.infer<typeof LinkedPrincipleContextSchema>;
export type JournalHorizonNode = z.infer<typeof JournalHorizonNodeSchema>;
export type JournalProfileDto = z.infer<typeof JournalProfileDtoSchema>;
export type UpdateJournalProfileBody = z.infer<typeof UpdateJournalProfileBodySchema>;
export type JournalEvidenceInputItem = z.infer<typeof JournalEvidenceInputItemSchema>;
export type JournalProjectEvidenceDto = z.infer<typeof JournalProjectEvidenceDtoSchema>;
export type JournalExperienceEvidenceDto = z.infer<typeof JournalExperienceEvidenceDtoSchema>;
export type JournalPostSummaryDto = z.infer<typeof JournalPostSummaryDtoSchema>;
export type JournalPostDetailDto = z.infer<typeof JournalPostDetailDtoSchema>;
export type CreateJournalPostBody = z.infer<typeof CreateJournalPostBodySchema>;
export type UpdateJournalPostBody = z.infer<typeof UpdateJournalPostBodySchema>;
export type PublicJournalData = z.infer<typeof PublicJournalDataSchema>;
export type PublicJournalPostDetailData = z.infer<typeof PublicJournalPostDetailDataSchema>;
