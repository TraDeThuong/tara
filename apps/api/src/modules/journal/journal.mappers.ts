import {
  JournalHorizonNodeSchema,
  JournalValueItemSchema,
  type JournalExperienceEvidenceDto,
  type JournalPostDetailDto,
  type JournalPostSummaryDto,
  type JournalProfileDto,
  type JournalProjectEvidenceDto,
  type JournalValueItem,
  type JournalValueItemDto,
  type JournalValueLinkedPost,
} from '@tara/contracts';
import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import { mapMediaSummary, MEDIA_SUMMARY_SELECT } from '../portfolio/portfolio.mappers.js';

export const JOURNAL_EVIDENCE_PROJECT_SELECT = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  role: true,
  context: true,
  organization: true,
  techStack: true,
  status: true,
} satisfies Prisma.ProjectSelect;

export const JOURNAL_EVIDENCE_EXPERIENCE_SELECT = {
  id: true,
  company: true,
  role: true,
  location: true,
  workMode: true,
  startDate: true,
  endDate: true,
  isCurrent: true,
  techStack: true,
  status: true,
} satisfies Prisma.WorkExperienceSelect;

export const JOURNAL_POST_PUBLIC_SUMMARY_INCLUDE = {
  coverImage: {
    select: MEDIA_SUMMARY_SELECT,
  },
  projectEvidences: {
    where: { project: { status: 'PUBLISHED' } },
    select: { id: true },
  },
  experienceEvidences: {
    where: { workExperience: { status: 'PUBLISHED' } },
    select: { id: true },
  },
} satisfies Prisma.JournalPostInclude;

export const JOURNAL_POST_DETAIL_INCLUDE_ADMIN = {
  coverImage: {
    select: MEDIA_SUMMARY_SELECT,
  },
  projectEvidences: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: {
      project: { select: JOURNAL_EVIDENCE_PROJECT_SELECT },
    },
  },
  experienceEvidences: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: {
      workExperience: { select: JOURNAL_EVIDENCE_EXPERIENCE_SELECT },
    },
  },
} satisfies Prisma.JournalPostInclude;

export const JOURNAL_POST_DETAIL_INCLUDE_PUBLIC = {
  coverImage: {
    select: MEDIA_SUMMARY_SELECT,
  },
  projectEvidences: {
    where: { project: { status: 'PUBLISHED' } },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: {
      project: { select: JOURNAL_EVIDENCE_PROJECT_SELECT },
    },
  },
  experienceEvidences: {
    where: { workExperience: { status: 'PUBLISHED' } },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: {
      workExperience: { select: JOURNAL_EVIDENCE_EXPERIENCE_SELECT },
    },
  },
} satisfies Prisma.JournalPostInclude;

export type JournalPostPublicSummaryRow = Omit<
  Prisma.JournalPostGetPayload<{ include: typeof JOURNAL_POST_PUBLIC_SUMMARY_INCLUDE }>,
  'content'
>;

export type JournalPostDetailRecord = Prisma.JournalPostGetPayload<{
  include: typeof JOURNAL_POST_DETAIL_INCLUDE_ADMIN;
}>;

export type JournalPostSummaryRow =
  | JournalPostPublicSummaryRow
  | Omit<JournalPostDetailRecord, 'content'>;

type JournalProfileRecord = Prisma.JournalProfileGetPayload<Record<string, never>>;

const ValuesArraySchema = z.array(JournalValueItemSchema).catch([]);
const HorizonsArraySchema = z.array(JournalHorizonNodeSchema).catch([]);

export function parseStoredJournalValues(valuesJson: unknown): JournalValueItem[] {
  return ValuesArraySchema.parse(valuesJson);
}

/**
 * Compute reading time in minutes from Markdown prose (~200 wpm, minimum 1 minute).
 */
export function computeReadingTimeMinutes(markdown: string): number {
  const plainText = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/[#>*_~\-\[\]()!]/g, ' ')
    .trim();
  if (!plainText) {
    return 1;
  }
  const words = plainText.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export interface MapJournalProfileOptions {
  linkedPostsById?: Map<string, JournalValueLinkedPost>;
  publicMode?: boolean;
}

export function mapJournalProfileDto(
  record: JournalProfileRecord,
  options: MapJournalProfileOptions = {},
): JournalProfileDto {
  const parsedValues = parseStoredJournalValues(record.valuesJson);
  const values: JournalValueItemDto[] = parsedValues.map((item) => {
    const rawPostId = item.postId ?? null;
    if (options.publicMode) {
      const linkedPost = rawPostId ? (options.linkedPostsById?.get(rawPostId) ?? null) : null;
      return {
        code: item.code,
        title: item.title,
        description: item.description,
        postId: linkedPost ? linkedPost.id : null,
        linkedPost,
      };
    }

    return {
      code: item.code,
      title: item.title,
      description: item.description,
      postId: rawPostId,
      linkedPost: null,
    };
  });

  return {
    id: record.id,
    ownerId: record.ownerId,
    headline: record.headline,
    subheadline: record.subheadline,
    storyMarkdown: record.storyMarkdown,
    values,
    futureMarkdown: record.futureMarkdown,
    horizons: HorizonsArraySchema.parse(record.horizonsJson),
    isPublished: record.isPublished,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function mapJournalPostSummaryDto(post: JournalPostSummaryRow): JournalPostSummaryDto {
  return {
    id: post.id,
    ownerId: post.ownerId,
    kind: post.kind,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    category: post.category,
    coverImageId: post.coverImageId,
    coverImage: mapMediaSummary(post.coverImage),
    readingTimeMinutes: post.readingTimeMinutes,
    featured: post.featured,
    status: post.status,
    projectEvidenceCount: post.projectEvidences.length,
    experienceEvidenceCount: post.experienceEvidences.length,
    publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
}

function mapProjectEvidenceDto(
  row: JournalPostDetailRecord['projectEvidences'][number],
): JournalProjectEvidenceDto {
  return {
    projectId: row.project.id,
    slug: row.project.slug,
    title: row.project.title,
    summary: row.project.summary,
    role: row.project.role,
    context: row.project.context,
    organization: row.project.organization,
    techStack: row.project.techStack,
    status: row.project.status,
    note: row.note,
    sortOrder: row.sortOrder,
  };
}

function mapExperienceEvidenceDto(
  row: JournalPostDetailRecord['experienceEvidences'][number],
): JournalExperienceEvidenceDto {
  return {
    workExperienceId: row.workExperience.id,
    company: row.workExperience.company,
    role: row.workExperience.role,
    location: row.workExperience.location,
    workMode: row.workExperience.workMode,
    startDate: row.workExperience.startDate.toISOString(),
    endDate: row.workExperience.endDate ? row.workExperience.endDate.toISOString() : null,
    isCurrent: row.workExperience.isCurrent,
    techStack: row.workExperience.techStack,
    status: row.workExperience.status,
    note: row.note,
    sortOrder: row.sortOrder,
  };
}

export function mapJournalPostDetailDto(post: JournalPostDetailRecord): JournalPostDetailDto {
  return {
    ...mapJournalPostSummaryDto(post),
    content: post.content,
    projectEvidences: post.projectEvidences.map(mapProjectEvidenceDto),
    experienceEvidences: post.experienceEvidences.map(mapExperienceEvidenceDto),
  };
}
