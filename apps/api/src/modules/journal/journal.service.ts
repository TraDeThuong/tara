import type {
  CreateJournalPostBody,
  JournalPostDetailDto,
  JournalProfileDto,
  PortfolioRevisionAction,
  PublicJournalData,
  PublicJournalPostDetailData,
  UpdateJournalPostBody,
  UpdateJournalProfileBody,
} from '@tara/contracts';
import { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/app-error.js';
import { emitPortfolioPublishedChange } from '../../shared/events/portfolio-events.js';
import {
  cleanupRemovedMediaObjectsAfterCommit,
  finalizeMediaAttachmentsInTx,
  verifyMediaAssetsBeforeTx,
} from '../portfolio/media-attachment.js';
import { resolvePublicOwnerId } from '../portfolio/portfolio.public.js';
import { recordPortfolioRevision, resolveUpdateAction } from '../portfolio/revision.service.js';
import { getPublicJournalCacheKey, invalidatePublicJournalCache, publicJournalCache } from './journal.cache.js';
import {
  computeReadingTimeMinutes,
  JOURNAL_POST_WITH_COVER_INCLUDE,
  mapJournalPostDetailDto,
  mapJournalPostSummaryDto,
  mapJournalProfileDto,
} from './journal.mappers.js';

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function toJsonInput(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

/**
 * Return the published personal Journal showcase and PUBLISHED article summaries via `MemoryCache`.
 */
export async function getPublicJournal(): Promise<PublicJournalData> {
  const ownerId = await resolvePublicOwnerId();
  const cacheKey = getPublicJournalCacheKey(ownerId);
  const cached = publicJournalCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const [profile, posts] = await Promise.all([
    prisma.journalProfile.findUnique({ where: { ownerId } }),
    prisma.journalPost.findMany({
      where: { ownerId, status: 'PUBLISHED' },
      orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }, { createdAt: 'desc' }],
      omit: { content: true },
      include: JOURNAL_POST_WITH_COVER_INCLUDE,
    }),
  ]);

  const payload: PublicJournalData = {
    journalProfile: profile && profile.isPublished ? mapJournalProfileDto(profile) : null,
    posts: posts.map(mapJournalPostSummaryDto),
  };

  publicJournalCache.set(cacheKey, payload);
  return payload;
}

/**
 * Return a single PUBLISHED Journal post by slug alongside the next published article for reading flow.
 */
export async function getPublicJournalPostBySlug(
  slug: string,
): Promise<PublicJournalPostDetailData> {
  const ownerId = await resolvePublicOwnerId();

  const [post, publishedPosts] = await Promise.all([
    prisma.journalPost.findFirst({
      where: {
        ownerId,
        slug,
        status: 'PUBLISHED',
      },
      include: JOURNAL_POST_WITH_COVER_INCLUDE,
    }),
    prisma.journalPost.findMany({
      where: { ownerId, status: 'PUBLISHED' },
      orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }, { createdAt: 'desc' }],
      omit: { content: true },
      include: JOURNAL_POST_WITH_COVER_INCLUDE,
    }),
  ]);

  if (!post) {
    throw AppError.notFound('JOURNAL_POST_NOT_FOUND', 'Journal article not found.');
  }

  const currentIdx = publishedPosts.findIndex((item) => item.id === post.id);
  let nextPostRecord = null;
  if (publishedPosts.length > 1 && currentIdx >= 0) {
    nextPostRecord = publishedPosts[(currentIdx + 1) % publishedPosts.length] ?? null;
  }

  return {
    post: mapJournalPostDetailDto(post),
    nextPost: nextPostRecord ? mapJournalPostSummaryDto(nextPostRecord) : null,
  };
}

export async function getAdminJournalProfile(ownerId: string): Promise<JournalProfileDto | null> {
  const profile = await prisma.journalProfile.findUnique({
    where: { ownerId },
  });
  return profile ? mapJournalProfileDto(profile) : null;
}

export async function upsertAdminJournalProfile(
  ownerId: string,
  body: UpdateJournalProfileBody,
): Promise<JournalProfileDto> {
  const { dto: updatedDto, affectsPublished } = await prisma.$transaction(async (tx) => {
    const existing = await tx.journalProfile.findUnique({
      where: { ownerId },
    });

    const saved = await tx.journalProfile.upsert({
      where: { ownerId },
      create: {
        ownerId,
        headline: body.headline,
        subheadline: body.subheadline ?? null,
        storyMarkdown: body.storyMarkdown,
        valuesJson: toJsonInput(body.values),
        futureMarkdown: body.futureMarkdown,
        horizonsJson: toJsonInput(body.horizons),
        isPublished: body.isPublished,
      },
      update: {
        headline: body.headline,
        subheadline: body.subheadline ?? null,
        storyMarkdown: body.storyMarkdown,
        valuesJson: toJsonInput(body.values),
        futureMarkdown: body.futureMarkdown,
        horizonsJson: toJsonInput(body.horizons),
        isPublished: body.isPublished,
      },
    });

    const beforeDto = existing ? mapJournalProfileDto(existing) : null;
    const afterDto = mapJournalProfileDto(saved);

    let action: PortfolioRevisionAction = 'UPDATED';
    if (!existing) {
      action = 'CREATED';
    } else if (existing.isPublished !== saved.isPublished) {
      action = saved.isPublished ? 'PUBLISHED' : 'UNPUBLISHED';
    }

    await recordPortfolioRevision(tx, {
      ownerId,
      entityType: 'JOURNAL_PROFILE',
      entityId: saved.id,
      action,
      summary: `${action === 'CREATED' ? 'Created' : action === 'PUBLISHED' ? 'Published' : action === 'UNPUBLISHED' ? 'Unpublished' : 'Updated'} Journal showcase "${saved.headline}"`,
      beforeJson: beforeDto,
      afterJson: afterDto,
    });

    return {
      dto: afterDto,
      affectsPublished: Boolean(existing?.isPublished || saved.isPublished),
    };
  });

  invalidatePublicJournalCache(ownerId);
  if (affectsPublished) {
    emitPortfolioPublishedChange(ownerId);
  }
  return updatedDto;
}

export async function listAdminJournalPosts(ownerId: string): Promise<JournalPostDetailDto[]> {
  const rows = await prisma.journalPost.findMany({
    where: { ownerId },
    orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
    include: JOURNAL_POST_WITH_COVER_INCLUDE,
  });
  return rows.map(mapJournalPostDetailDto);
}

export async function getAdminJournalPostById(
  ownerId: string,
  id: string,
): Promise<JournalPostDetailDto> {
  const post = await prisma.journalPost.findFirst({
    where: { id, ownerId },
    include: JOURNAL_POST_WITH_COVER_INCLUDE,
  });

  if (!post) {
    throw AppError.notFound('JOURNAL_POST_NOT_FOUND', 'Journal article not found.');
  }

  return mapJournalPostDetailDto(post);
}

export async function createAdminJournalPost(
  ownerId: string,
  body: CreateJournalPostBody,
): Promise<JournalPostDetailDto> {
  if (body.coverImageId) {
    await verifyMediaAssetsBeforeTx(ownerId, [
      { id: body.coverImageId, allowedPurposes: ['JOURNAL_COVER'] },
    ]);
  }

  const readingTimeMinutes = computeReadingTimeMinutes(body.content);
  const publishedAt = body.status === 'PUBLISHED' ? new Date() : null;

  let createdDto: JournalPostDetailDto;
  try {
    createdDto = await prisma.$transaction(async (tx) => {
      const created = await tx.journalPost.create({
        data: {
          ownerId,
          title: body.title,
          slug: body.slug,
          excerpt: body.excerpt,
          content: body.content,
          category: body.category,
          coverImageId: body.coverImageId ?? null,
          readingTimeMinutes,
          featured: body.featured,
          status: body.status,
          publishedAt,
        },
        include: JOURNAL_POST_WITH_COVER_INCLUDE,
      });

      await finalizeMediaAttachmentsInTx(tx, ownerId, {
        attachIds: [body.coverImageId],
      });

      const dto = mapJournalPostDetailDto(created);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'JOURNAL_POST',
        entityId: created.id,
        action: 'CREATED',
        summary: `Created journal post "${created.title}" (${created.status})`,
        beforeJson: null,
        afterJson: dto,
      });

      return dto;
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw AppError.conflict('SLUG_CONFLICT', 'A journal article with this slug already exists.');
    }
    throw error;
  }

  invalidatePublicJournalCache(ownerId);
  if (createdDto.status === 'PUBLISHED') {
    emitPortfolioPublishedChange(ownerId);
  }
  return createdDto;
}

export async function updateAdminJournalPost(
  ownerId: string,
  id: string,
  body: UpdateJournalPostBody,
): Promise<JournalPostDetailDto> {
  const existing = await prisma.journalPost.findFirst({
    where: { id, ownerId },
    include: JOURNAL_POST_WITH_COVER_INCLUDE,
  });

  if (!existing) {
    throw AppError.notFound('JOURNAL_POST_NOT_FOUND', 'Journal article not found.');
  }

  if (body.coverImageId) {
    await verifyMediaAssetsBeforeTx(ownerId, [
      { id: body.coverImageId, allowedPurposes: ['JOURNAL_COVER'] },
    ]);
  }

  const nextStatus = body.status ?? existing.status;
  const nextContent = body.content ?? existing.content;
  const readingTimeMinutes =
    body.content !== undefined
      ? computeReadingTimeMinutes(nextContent)
      : existing.readingTimeMinutes;
  const nextPublishedAt =
    nextStatus === 'PUBLISHED' && existing.publishedAt === null
      ? new Date()
      : existing.publishedAt;
  const nextCoverImageId =
    body.coverImageId !== undefined ? body.coverImageId : existing.coverImageId;

  let result: { dto: JournalPostDetailDto; removedStorageKeys: string[] };
  try {
    result = await prisma.$transaction(async (tx) => {
      const updated = await tx.journalPost.update({
        where: { id: existing.id },
        data: {
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.slug !== undefined ? { slug: body.slug } : {}),
          ...(body.excerpt !== undefined ? { excerpt: body.excerpt } : {}),
          ...(body.content !== undefined ? { content: body.content, readingTimeMinutes } : {}),
          ...(body.category !== undefined ? { category: body.category } : {}),
          ...(body.coverImageId !== undefined ? { coverImageId: body.coverImageId } : {}),
          ...(body.featured !== undefined ? { featured: body.featured } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          publishedAt: nextPublishedAt,
        },
        include: JOURNAL_POST_WITH_COVER_INCLUDE,
      });

      const removedStorageKeys = await finalizeMediaAttachmentsInTx(tx, ownerId, {
        attachIds: [nextCoverImageId],
        candidateCleanupIds:
          existing.coverImageId && existing.coverImageId !== nextCoverImageId
            ? [existing.coverImageId]
            : [],
      });

      const beforeDto = mapJournalPostDetailDto(existing);
      const afterDto = mapJournalPostDetailDto(updated);
      const action = resolveUpdateAction('JOURNAL_POST', existing, updated);

      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'JOURNAL_POST',
        entityId: updated.id,
        action,
        summary: `${action === 'PUBLISHED' ? 'Published' : action === 'UNPUBLISHED' ? 'Unpublished' : 'Updated'} journal post "${updated.title}"`,
        beforeJson: beforeDto,
        afterJson: afterDto,
      });

      return { dto: afterDto, removedStorageKeys };
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw AppError.conflict('SLUG_CONFLICT', 'A journal article with this slug already exists.');
    }
    throw error;
  }

  await cleanupRemovedMediaObjectsAfterCommit(result.removedStorageKeys);
  invalidatePublicJournalCache(ownerId);
  if (existing.status === 'PUBLISHED' || result.dto.status === 'PUBLISHED') {
    emitPortfolioPublishedChange(ownerId);
  }
  return result.dto;
}

export async function deleteAdminJournalPost(ownerId: string, id: string): Promise<void> {
  const { removedStorageKeys, wasPublished } = await prisma.$transaction(async (tx) => {
    const existing = await tx.journalPost.findFirst({
      where: { id, ownerId },
      include: JOURNAL_POST_WITH_COVER_INCLUDE,
    });

    if (!existing) {
      throw AppError.notFound('JOURNAL_POST_NOT_FOUND', 'Journal article not found.');
    }

    const beforeDto = mapJournalPostDetailDto(existing);

    await tx.journalPost.delete({
      where: { id: existing.id },
    });

    const keys = await finalizeMediaAttachmentsInTx(tx, ownerId, {
      candidateCleanupIds: [existing.coverImageId],
    });

    await recordPortfolioRevision(tx, {
      ownerId,
      entityType: 'JOURNAL_POST',
      entityId: existing.id,
      action: 'DELETED',
      summary: `Deleted journal post "${existing.title}"`,
      beforeJson: beforeDto,
      afterJson: null,
    });

    return {
      removedStorageKeys: keys,
      wasPublished: existing.status === 'PUBLISHED',
    };
  });

  await cleanupRemovedMediaObjectsAfterCommit(removedStorageKeys);
  invalidatePublicJournalCache(ownerId);
  if (wasPublished) {
    emitPortfolioPublishedChange(ownerId);
  }
}
