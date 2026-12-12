import {
  JournalHorizonNodeSchema,
  JournalValueItemSchema,
  type JournalPostDetailDto,
  type JournalPostSummaryDto,
  type JournalProfileDto,
} from '@tara/contracts';
import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client.js';
import { mapMediaSummary, MEDIA_SUMMARY_SELECT } from '../portfolio/portfolio.mappers.js';

export const JOURNAL_POST_WITH_COVER_INCLUDE = {
  coverImage: {
    select: MEDIA_SUMMARY_SELECT,
  },
} satisfies Prisma.JournalPostInclude;

export type JournalPostWithCover = Prisma.JournalPostGetPayload<{
  include: typeof JOURNAL_POST_WITH_COVER_INCLUDE;
}>;

export type JournalPostSummaryRow = Omit<JournalPostWithCover, 'content'>;

type JournalProfileRecord = Prisma.JournalProfileGetPayload<Record<string, never>>;

const ValuesArraySchema = z.array(JournalValueItemSchema).catch([]);
const HorizonsArraySchema = z.array(JournalHorizonNodeSchema).catch([]);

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

export function mapJournalProfileDto(record: JournalProfileRecord): JournalProfileDto {
  return {
    id: record.id,
    ownerId: record.ownerId,
    headline: record.headline,
    subheadline: record.subheadline,
    storyMarkdown: record.storyMarkdown,
    values: ValuesArraySchema.parse(record.valuesJson),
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
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    category: post.category,
    coverImageId: post.coverImageId,
    coverImage: mapMediaSummary(post.coverImage),
    readingTimeMinutes: post.readingTimeMinutes,
    featured: post.featured,
    status: post.status,
    publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
}

export function mapJournalPostDetailDto(post: JournalPostWithCover): JournalPostDetailDto {
  return {
    ...mapJournalPostSummaryDto(post),
    content: post.content,
  };
}
