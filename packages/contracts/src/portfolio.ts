import { z } from 'zod';
import { PaginationQuerySchema } from './api.js';
import {
  ContentStatusSchema,
  MediaPurposeSchema,
  PortfolioEntityTypeSchema,
  PortfolioRevisionActionSchema,
  ProjectContextSchema,
  SkillProficiencySchema,
} from './enums.js';

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID_REGEX = /^\d{6,12}$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HTTP_URL_REGEX = /^https?:\/\/([^/?#:]+)(?::\d{1,5})?(\/[^?#]*)?(?:\?([^#]*))?(?:#.*)?$/i;

export function isValidHttpUrl(value: string): boolean {
  const result = z.url({ protocol: /^https?$/ }).safeParse(value);
  return result.success;
}

export function isValidVideoDemoUrl(value: string): boolean {
  if (!isValidHttpUrl(value)) {
    return false;
  }

  const match = HTTP_URL_REGEX.exec(value);
  if (!match) {
    return false;
  }

  const host = (match[1] ?? '').toLowerCase();
  const pathname = match[2] ?? '/';
  const query = match[3] ?? '';
  const segments = pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    return YOUTUBE_ID_REGEX.test(segments[0] ?? '');
  }

  if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
    let id = '';
    if (query) {
      for (const pair of query.split('&')) {
        const [rawKey, rawVal = ''] = pair.split('=');
        if (rawKey === 'v') {
          id = decodeURIComponent(rawVal);
          break;
        }
      }
    }
    if (!id && (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live')) {
      id = segments[1] ?? '';
    }
    return YOUTUBE_ID_REGEX.test(id);
  }

  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const id =
      host === 'player.vimeo.com' && segments[0] === 'video'
        ? (segments[1] ?? '')
        : (segments[0] ?? '');
    return VIMEO_ID_REGEX.test(id);
  }

  return false;
}

export const UuidParamSchema = z.object({
  id: z.uuid(),
});

export const ProjectSlugParamSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(SLUG_REGEX, 'Slug must be lowercase kebab-case.'),
});

export const IsoDateStringSchema = z
  .string()
  .trim()
  .min(1)
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid ISO date string.');

export const HttpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(isValidHttpUrl, 'Must be a valid HTTP or HTTPS URL.');

export const VideoDemoUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(isValidVideoDemoUrl, 'Must be a valid YouTube or Vimeo video URL.');

export const SocialLinksSchema = z.record(z.string().trim().min(1).max(64), HttpUrlSchema);

export const MediaSummarySchema = z.object({
  id: z.uuid(),
  publicUrl: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  purpose: MediaPurposeSchema,
});

export const ProfileDtoSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  fullName: z.string(),
  nickname: z.string().nullable(),
  headline: z.string(),
  bioShort: z.string(),
  bioLong: z.string(),
  location: z.string().nullable(),
  openToWork: z.boolean(),
  contactEmail: z.string().nullable(),
  socialLinks: SocialLinksSchema,
  defaultLocale: z.string(),
  avatarId: z.uuid().nullable(),
  avatar: MediaSummarySchema.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const SkillDtoSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  name: z.string(),
  category: z.string(),
  proficiency: SkillProficiencySchema,
  status: ContentStatusSchema,
  sortOrder: z.number().int(),
  featured: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const WorkExperienceDtoSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  company: z.string(),
  role: z.string(),
  location: z.string().nullable(),
  workMode: z.string().nullable(),
  startDate: z.string(),
  endDate: z.string().nullable(),
  isCurrent: z.boolean(),
  summary: z.string(),
  achievements: z.array(z.string()),
  techStack: z.array(z.string()),
  status: ContentStatusSchema,
  sortOrder: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const ProjectMediaItemDtoSchema = z.object({
  id: z.uuid(),
  projectId: z.uuid(),
  mediaAssetId: z.uuid(),
  caption: z.string().nullable(),
  sortOrder: z.number().int(),
  createdAt: z.string(),
  mediaAsset: MediaSummarySchema,
});

export const ProjectDtoSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  title: z.string(),
  slug: z.string(),
  summary: z.string(),
  description: z.string(),
  role: z.string().nullable(),
  context: ProjectContextSchema,
  organization: z.string().nullable(),
  teamSize: z.number().int().nullable(),
  contributions: z.array(z.string()),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  isCurrent: z.boolean(),
  techStack: z.array(z.string()),
  repoUrl: z.string().nullable(),
  liveUrl: z.string().nullable(),
  demoAccessNote: z.string().nullable(),
  videoUrl: z.string().nullable(),
  thumbnailId: z.uuid().nullable(),
  videoThumbnailId: z.uuid().nullable(),
  thumbnail: MediaSummarySchema.nullable(),
  videoThumbnail: MediaSummarySchema.nullable(),
  gallery: z.array(ProjectMediaItemDtoSchema),
  featured: z.boolean(),
  status: ContentStatusSchema,
  sortOrder: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const EducationDtoSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  institution: z.string(),
  degree: z.string(),
  fieldOfStudy: z.string().nullable(),
  startDate: z.string(),
  endDate: z.string().nullable(),
  isCurrent: z.boolean(),
  highlights: z.array(z.string()),
  logoId: z.uuid().nullable(),
  logo: MediaSummarySchema.nullable(),
  status: ContentStatusSchema,
  sortOrder: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const CertificationDtoSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  name: z.string(),
  issuer: z.string(),
  issueDate: z.string(),
  expiryDate: z.string().nullable(),
  credentialId: z.string().nullable(),
  credentialUrl: z.string().nullable(),
  imageId: z.uuid().nullable(),
  image: MediaSummarySchema.nullable(),
  status: ContentStatusSchema,
  sortOrder: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const PortfolioRevisionDtoSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  entityType: PortfolioEntityTypeSchema,
  entityId: z.uuid(),
  action: PortfolioRevisionActionSchema,
  summary: z.string(),
  beforeJson: z.unknown().nullable(),
  afterJson: z.unknown().nullable(),
  createdAt: z.string(),
});

export const PublicPortfolioDataSchema = z.object({
  profile: ProfileDtoSchema,
  skills: z.array(SkillDtoSchema),
  experiences: z.array(WorkExperienceDtoSchema),
  projects: z.array(ProjectDtoSchema),
  education: z.array(EducationDtoSchema),
  certifications: z.array(CertificationDtoSchema),
});

export const PublicProjectDetailDataSchema = z.object({
  project: ProjectDtoSchema,
});

export const UpdateProfileBodySchema = z.object({
  fullName: z.string().trim().min(1).max(160),
  nickname: z.string().trim().max(80).nullable().optional(),
  headline: z.string().trim().min(1).max(240),
  bioShort: z.string().trim().min(1).max(500),
  bioLong: z.string().trim().min(1).max(15000),
  location: z.string().trim().max(160).nullable().optional(),
  openToWork: z.boolean().optional(),
  contactEmail: z.email().max(255).nullable().optional(),
  socialLinks: SocialLinksSchema.optional(),
  defaultLocale: z.string().trim().min(2).max(16).optional(),
  avatarId: z.uuid().nullable().optional(),
});

/** Maximum Signature / Core Stack skills per owner (DEC-050). */
export const SKILL_FEATURED_MAX = 5;

export const CreateSkillBodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(120),
  proficiency: SkillProficiencySchema,
  status: ContentStatusSchema.default('DRAFT'),
  sortOrder: z.number().int().min(0).max(10000).default(0),
  featured: z.boolean().default(false),
});

export const UpdateSkillBodySchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    category: z.string().trim().min(1).max(120).optional(),
    proficiency: SkillProficiencySchema.optional(),
    status: ContentStatusSchema.optional(),
    sortOrder: z.number().int().min(0).max(10000).optional(),
    featured: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  });

function validateCurrentDateRange(
  data: {
    startDate?: string;
    endDate?: string | null;
    isCurrent?: boolean;
  },
  ctx: z.RefinementCtx,
): void {
  if (data.isCurrent === true && data.endDate !== undefined && data.endDate !== null) {
    ctx.addIssue({
      code: 'custom',
      path: ['endDate'],
      message: 'endDate must be null or omitted when isCurrent is true.',
    });
  }

  if (data.startDate && data.endDate) {
    if (Date.parse(data.endDate) < Date.parse(data.startDate)) {
      ctx.addIssue({
        code: 'custom',
        path: ['endDate'],
        message: 'endDate must be on or after startDate.',
      });
    }
  }
}

const WorkExperienceBaseFieldsSchema = z.object({
  company: z.string().trim().min(1).max(160),
  role: z.string().trim().min(1).max(160),
  location: z.string().trim().max(160).nullable().optional(),
  workMode: z.string().trim().max(80).nullable().optional(),
  startDate: IsoDateStringSchema,
  endDate: IsoDateStringSchema.nullable().optional(),
  isCurrent: z.boolean(),
  summary: z.string().trim().min(1).max(5000),
  achievements: z.array(z.string().trim().min(1).max(500)).max(30),
  techStack: z.array(z.string().trim().min(1).max(80)).max(40),
  status: ContentStatusSchema,
  sortOrder: z.number().int().min(0).max(10000),
});

export const CreateWorkExperienceBodySchema = WorkExperienceBaseFieldsSchema.extend({
  isCurrent: WorkExperienceBaseFieldsSchema.shape.isCurrent.default(false),
  achievements: WorkExperienceBaseFieldsSchema.shape.achievements.default([]),
  techStack: WorkExperienceBaseFieldsSchema.shape.techStack.default([]),
  status: WorkExperienceBaseFieldsSchema.shape.status.default('DRAFT'),
  sortOrder: WorkExperienceBaseFieldsSchema.shape.sortOrder.default(0),
}).superRefine(validateCurrentDateRange);

export const UpdateWorkExperienceBodySchema = WorkExperienceBaseFieldsSchema.partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  })
  .superRefine(validateCurrentDateRange);

export const ProjectGalleryInputItemSchema = z.object({
  mediaAssetId: z.uuid(),
  caption: z.string().trim().max(240).nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).default(0),
});

function validateUniqueGalleryAssets(
  data: { gallery?: Array<{ mediaAssetId: string }> },
  ctx: z.RefinementCtx,
): void {
  if (!data.gallery || data.gallery.length === 0) {
    return;
  }
  const seen = new Set<string>();
  for (let i = 0; i < data.gallery.length; i += 1) {
    const id = data.gallery[i]!.mediaAssetId;
    if (seen.has(id)) {
      ctx.addIssue({
        code: 'custom',
        path: ['gallery', i, 'mediaAssetId'],
        message: 'Duplicate mediaAssetId in project gallery.',
      });
    }
    seen.add(id);
  }
}

const ProjectBaseFieldsSchema = z.object({
  title: z.string().trim().min(1).max(160),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .regex(SLUG_REGEX, 'Slug must be lowercase kebab-case.'),
  summary: z.string().trim().min(1).max(500),
  description: z.string().trim().min(1).max(30000),
  role: z.string().trim().max(160).nullable().optional(),
  context: ProjectContextSchema,
  organization: z.string().trim().max(200).nullable().optional(),
  /** Number of people on the project; 1 (or null) means a solo project. */
  teamSize: z.number().int().min(1).max(500).nullable().optional(),
  /** What the owner personally did, one item per entry (key evidence for team projects). */
  contributions: z.array(z.string().trim().min(1).max(500)).max(30),
  startDate: IsoDateStringSchema,
  endDate: IsoDateStringSchema.nullable().optional(),
  isCurrent: z.boolean(),
  techStack: z.array(z.string().trim().min(1).max(80)).max(40),
  repoUrl: HttpUrlSchema.nullable().optional(),
  liveUrl: HttpUrlSchema.nullable().optional(),
  /** Free-text demo access shown publicly (e.g. demo accounts). Never real credentials. */
  demoAccessNote: z.string().trim().max(2000).nullable().optional(),
  videoUrl: VideoDemoUrlSchema.nullable().optional(),
  thumbnailId: z.uuid().nullable().optional(),
  videoThumbnailId: z.uuid().nullable().optional(),
  gallery: z.array(ProjectGalleryInputItemSchema).max(20).optional(),
  featured: z.boolean(),
  status: ContentStatusSchema,
  sortOrder: z.number().int().min(0).max(10000),
});

const projectCreateDefaults = {
  context: ProjectBaseFieldsSchema.shape.context.default('PERSONAL'),
  contributions: ProjectBaseFieldsSchema.shape.contributions.default([]),
  isCurrent: ProjectBaseFieldsSchema.shape.isCurrent.default(false),
  techStack: ProjectBaseFieldsSchema.shape.techStack.default([]),
  featured: ProjectBaseFieldsSchema.shape.featured.default(false),
  status: ProjectBaseFieldsSchema.shape.status.default('DRAFT'),
  sortOrder: ProjectBaseFieldsSchema.shape.sortOrder.default(0),
};

export const CreateProjectBodySchema = ProjectBaseFieldsSchema.extend(projectCreateDefaults)
  .superRefine(validateUniqueGalleryAssets)
  .superRefine(validateCurrentDateRange);

export const UpdateProjectBodySchema = ProjectBaseFieldsSchema.partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  })
  .superRefine(validateUniqueGalleryAssets)
  .superRefine(validateCurrentDateRange);

const EducationBaseFieldsSchema = z.object({
  institution: z.string().trim().min(1).max(200),
  degree: z.string().trim().min(1).max(160),
  fieldOfStudy: z.string().trim().max(160).nullable().optional(),
  startDate: IsoDateStringSchema,
  endDate: IsoDateStringSchema.nullable().optional(),
  isCurrent: z.boolean(),
  highlights: z.array(z.string().trim().min(1).max(500)).max(30),
  logoId: z.uuid().nullable().optional(),
  status: ContentStatusSchema,
  sortOrder: z.number().int().min(0).max(10000),
});

export const CreateEducationBodySchema = EducationBaseFieldsSchema.extend({
  isCurrent: EducationBaseFieldsSchema.shape.isCurrent.default(false),
  highlights: EducationBaseFieldsSchema.shape.highlights.default([]),
  status: EducationBaseFieldsSchema.shape.status.default('DRAFT'),
  sortOrder: EducationBaseFieldsSchema.shape.sortOrder.default(0),
}).superRefine(validateCurrentDateRange);

export const UpdateEducationBodySchema = EducationBaseFieldsSchema.partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  })
  .superRefine(validateCurrentDateRange);

function validateCertificationDateRange(
  data: {
    issueDate?: string;
    expiryDate?: string | null;
  },
  ctx: z.RefinementCtx,
): void {
  if (data.issueDate && data.expiryDate) {
    if (Date.parse(data.expiryDate) < Date.parse(data.issueDate)) {
      ctx.addIssue({
        code: 'custom',
        path: ['expiryDate'],
        message: 'expiryDate must be on or after issueDate.',
      });
    }
  }
}

const CertificationBaseFieldsSchema = z.object({
  name: z.string().trim().min(1).max(200),
  issuer: z.string().trim().min(1).max(200),
  issueDate: IsoDateStringSchema,
  expiryDate: IsoDateStringSchema.nullable().optional(),
  credentialId: z.string().trim().max(160).nullable().optional(),
  credentialUrl: HttpUrlSchema.nullable().optional(),
  imageId: z.uuid().nullable().optional(),
  status: ContentStatusSchema,
  sortOrder: z.number().int().min(0).max(10000),
});

export const CreateCertificationBodySchema = CertificationBaseFieldsSchema.extend({
  status: CertificationBaseFieldsSchema.shape.status.default('DRAFT'),
  sortOrder: CertificationBaseFieldsSchema.shape.sortOrder.default(0),
}).superRefine(validateCertificationDateRange);

export const UpdateCertificationBodySchema = CertificationBaseFieldsSchema.partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided.',
  })
  .superRefine(validateCertificationDateRange);

// ---------------------------------------------------------------------------
// Structured import (DEC-049)
//
// Import items are the create bodies minus media references (R2 assets are
// uploaded through the form, never typed by hand) and are `strict`, so a
// misspelled key (`techstack`) is reported instead of being silently dropped.
// The Admin CMS validates pasted YAML/JSON with the same item schema the bulk
// endpoints use, so client and server never disagree.
// ---------------------------------------------------------------------------

/** Maximum items accepted by one `POST /admin/<entity>/bulk` request. */
export const PORTFOLIO_BULK_MAX_ITEMS = 50;

export const SkillImportItemSchema = CreateSkillBodySchema.strict();

export const WorkExperienceImportItemSchema = WorkExperienceBaseFieldsSchema.extend({
  isCurrent: WorkExperienceBaseFieldsSchema.shape.isCurrent.default(false),
  achievements: WorkExperienceBaseFieldsSchema.shape.achievements.default([]),
  techStack: WorkExperienceBaseFieldsSchema.shape.techStack.default([]),
  status: WorkExperienceBaseFieldsSchema.shape.status.default('DRAFT'),
  sortOrder: WorkExperienceBaseFieldsSchema.shape.sortOrder.default(0),
})
  .strict()
  .superRefine(validateCurrentDateRange);

export const ProjectImportItemSchema = ProjectBaseFieldsSchema.omit({
  thumbnailId: true,
  videoThumbnailId: true,
  gallery: true,
})
  .extend(projectCreateDefaults)
  .strict()
  .superRefine(validateCurrentDateRange);

export const EducationImportItemSchema = EducationBaseFieldsSchema.omit({ logoId: true })
  .extend({
    isCurrent: EducationBaseFieldsSchema.shape.isCurrent.default(false),
    highlights: EducationBaseFieldsSchema.shape.highlights.default([]),
    status: EducationBaseFieldsSchema.shape.status.default('DRAFT'),
    sortOrder: EducationBaseFieldsSchema.shape.sortOrder.default(0),
  })
  .strict()
  .superRefine(validateCurrentDateRange);

export const CertificationImportItemSchema = CertificationBaseFieldsSchema.omit({ imageId: true })
  .extend({
    status: CertificationBaseFieldsSchema.shape.status.default('DRAFT'),
    sortOrder: CertificationBaseFieldsSchema.shape.sortOrder.default(0),
  })
  .strict()
  .superRefine(validateCertificationDateRange);

/**
 * Reject two items in one batch sharing a DB-unique value (skill `name`, project `slug`),
 * so the whole batch fails validation before touching the database.
 */
function uniqueItemField<K extends string>(field: K) {
  return (data: { items: Array<Record<K, string>> }, ctx: z.RefinementCtx): void => {
    const firstIndex = new Map<string, number>();
    data.items.forEach((item, index) => {
      const value = item[field];
      const previous = firstIndex.get(value);
      if (previous !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path: ['items', index, field],
          message: `Duplicate ${field} "${value}" (same as item #${previous + 1}).`,
        });
        return;
      }
      firstIndex.set(value, index);
    });
  };
}

function bulkItems<T extends z.ZodType>(item: T) {
  return z.array(item).min(1).max(PORTFOLIO_BULK_MAX_ITEMS);
}

export const BulkCreateSkillsBodySchema = z
  .object({ items: bulkItems(SkillImportItemSchema) })
  .superRefine(uniqueItemField('name'))
  .superRefine((data, ctx) => {
    const featuredCount = data.items.filter((item) => item.featured).length;
    if (featuredCount > SKILL_FEATURED_MAX) {
      ctx.addIssue({
        code: 'custom',
        path: ['items'],
        message: `At most ${SKILL_FEATURED_MAX} skills can be featured (got ${featuredCount}).`,
      });
    }
  });

export const BulkCreateWorkExperiencesBodySchema = z.object({
  items: bulkItems(WorkExperienceImportItemSchema),
});

export const BulkCreateProjectsBodySchema = z
  .object({ items: bulkItems(ProjectImportItemSchema) })
  .superRefine(uniqueItemField('slug'));

export const BulkCreateEducationBodySchema = z.object({
  items: bulkItems(EducationImportItemSchema),
});

export const BulkCreateCertificationsBodySchema = z.object({
  items: bulkItems(CertificationImportItemSchema),
});

export const ListPortfolioRevisionsQuerySchema = PaginationQuerySchema.extend({
  entityType: PortfolioEntityTypeSchema.optional(),
  entityId: z.uuid().optional(),
});

export type UuidParam = z.infer<typeof UuidParamSchema>;
export type ProjectSlugParam = z.infer<typeof ProjectSlugParamSchema>;
export type MediaSummary = z.infer<typeof MediaSummarySchema>;
export type ProfileDto = z.infer<typeof ProfileDtoSchema>;
export type SkillDto = z.infer<typeof SkillDtoSchema>;
export type WorkExperienceDto = z.infer<typeof WorkExperienceDtoSchema>;
export type ProjectMediaItemDto = z.infer<typeof ProjectMediaItemDtoSchema>;
export type ProjectDto = z.infer<typeof ProjectDtoSchema>;
export type EducationDto = z.infer<typeof EducationDtoSchema>;
export type CertificationDto = z.infer<typeof CertificationDtoSchema>;
export type PortfolioRevisionDto = z.infer<typeof PortfolioRevisionDtoSchema>;
export type PublicPortfolioData = z.infer<typeof PublicPortfolioDataSchema>;
export type PublicProjectDetailData = z.infer<typeof PublicProjectDetailDataSchema>;

export type UpdateProfileBody = z.infer<typeof UpdateProfileBodySchema>;
export type CreateSkillBody = z.infer<typeof CreateSkillBodySchema>;
export type UpdateSkillBody = z.infer<typeof UpdateSkillBodySchema>;
export type CreateWorkExperienceBody = z.infer<typeof CreateWorkExperienceBodySchema>;
export type UpdateWorkExperienceBody = z.infer<typeof UpdateWorkExperienceBodySchema>;
export type ProjectGalleryInputItem = z.infer<typeof ProjectGalleryInputItemSchema>;
export type CreateProjectBody = z.infer<typeof CreateProjectBodySchema>;
export type UpdateProjectBody = z.infer<typeof UpdateProjectBodySchema>;
export type CreateEducationBody = z.infer<typeof CreateEducationBodySchema>;
export type UpdateEducationBody = z.infer<typeof UpdateEducationBodySchema>;
export type CreateCertificationBody = z.infer<typeof CreateCertificationBodySchema>;
export type UpdateCertificationBody = z.infer<typeof UpdateCertificationBodySchema>;
export type ListPortfolioRevisionsQuery = z.infer<typeof ListPortfolioRevisionsQuerySchema>;

export type SkillImportItem = z.infer<typeof SkillImportItemSchema>;
export type WorkExperienceImportItem = z.infer<typeof WorkExperienceImportItemSchema>;
export type ProjectImportItem = z.infer<typeof ProjectImportItemSchema>;
export type EducationImportItem = z.infer<typeof EducationImportItemSchema>;
export type CertificationImportItem = z.infer<typeof CertificationImportItemSchema>;
export type BulkCreateSkillsBody = z.infer<typeof BulkCreateSkillsBodySchema>;
export type BulkCreateWorkExperiencesBody = z.infer<typeof BulkCreateWorkExperiencesBodySchema>;
export type BulkCreateProjectsBody = z.infer<typeof BulkCreateProjectsBodySchema>;
export type BulkCreateEducationBody = z.infer<typeof BulkCreateEducationBodySchema>;
export type BulkCreateCertificationsBody = z.infer<typeof BulkCreateCertificationsBodySchema>;
