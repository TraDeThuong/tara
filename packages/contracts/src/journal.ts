import { z } from 'zod';
import { ContentStatusSchema } from './enums.js';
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

export const JournalValueItemSchema = z.object({
  code: z.string().trim().min(1).max(24),
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(400),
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
  values: z.array(JournalValueItemSchema),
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

export const JournalPostSummaryDtoSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  title: z.string(),
  slug: z.string(),
  excerpt: z.string(),
  category: z.string(),
  coverImageId: z.uuid().nullable(),
  coverImage: MediaSummarySchema.nullable(),
  readingTimeMinutes: z.number().int().positive(),
  featured: z.boolean(),
  status: ContentStatusSchema,
  publishedAt: IsoDateStringSchema.nullable(),
  createdAt: IsoDateStringSchema,
  updatedAt: IsoDateStringSchema,
});

export const JournalPostDetailDtoSchema = JournalPostSummaryDtoSchema.extend({
  content: z.string(),
});

const JournalPostBaseFieldsSchema = z.object({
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
});

export const CreateJournalPostBodySchema = JournalPostBaseFieldsSchema.extend({
  featured: JournalPostBaseFieldsSchema.shape.featured.default(false),
  status: JournalPostBaseFieldsSchema.shape.status.default('DRAFT'),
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
});

export type JournalSlugParam = z.infer<typeof JournalSlugParamSchema>;
export type JournalValueItem = z.infer<typeof JournalValueItemSchema>;
export type JournalHorizonNode = z.infer<typeof JournalHorizonNodeSchema>;
export type JournalProfileDto = z.infer<typeof JournalProfileDtoSchema>;
export type UpdateJournalProfileBody = z.infer<typeof UpdateJournalProfileBodySchema>;
export type JournalPostSummaryDto = z.infer<typeof JournalPostSummaryDtoSchema>;
export type JournalPostDetailDto = z.infer<typeof JournalPostDetailDtoSchema>;
export type CreateJournalPostBody = z.infer<typeof CreateJournalPostBodySchema>;
export type UpdateJournalPostBody = z.infer<typeof UpdateJournalPostBodySchema>;
export type PublicJournalData = z.infer<typeof PublicJournalDataSchema>;
export type PublicJournalPostDetailData = z.infer<typeof PublicJournalPostDetailDataSchema>;
