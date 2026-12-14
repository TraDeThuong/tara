import type {
  CreateJournalPostBody,
  JournalEvidenceInputItem,
  JournalPostDetailDto,
  JournalProfileDto,
  JournalValueLinkedPost,
  LinkedPrincipleContext,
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
  JOURNAL_POST_DETAIL_INCLUDE_ADMIN,
  JOURNAL_POST_DETAIL_INCLUDE_PUBLIC,
  JOURNAL_POST_PUBLIC_SUMMARY_INCLUDE,
  mapJournalPostDetailDto,
  mapJournalPostSummaryDto,
  mapJournalProfileDto,
  parseStoredJournalValues,
} from './journal.mappers.js';

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function toJsonInput(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function normalizeEvidenceNote(note: string | null | undefined): string | null {
  const trimmed = note?.trim();
  return trimmed ? trimmed : null;
}

async function verifyEvidenceOwnership(
  ownerId: string,
  projectEvidences?: JournalEvidenceInputItem[],
  experienceEvidences?: JournalEvidenceInputItem[],
): Promise<void> {
  if (projectEvidences && projectEvidences.length > 0) {
    const uniqueProjectIds = Array.from(new Set(projectEvidences.map((item) => item.id)));
    if (uniqueProjectIds.length !== projectEvidences.length) {
      throw AppError.badRequest('DUPLICATE_EVIDENCE', 'Duplicate project evidence items are not allowed.');
    }
    const ownedCount = await prisma.project.count({
      where: { ownerId, id: { in: uniqueProjectIds } },
    });
    if (ownedCount !== uniqueProjectIds.length) {
      throw AppError.notFound('PROJECT_NOT_FOUND', 'One or more attached projects were not found.');
    }
  }

  if (experienceEvidences && experienceEvidences.length > 0) {
    const uniqueExperienceIds = Array.from(new Set(experienceEvidences.map((item) => item.id)));
    if (uniqueExperienceIds.length !== experienceEvidences.length) {
      throw AppError.badRequest(
        'DUPLICATE_EVIDENCE',
        'Duplicate work experience evidence items are not allowed.',
      );
    }
    const ownedCount = await prisma.workExperience.count({
      where: { ownerId, id: { in: uniqueExperienceIds } },
    });
    if (ownedCount !== uniqueExperienceIds.length) {
      throw AppError.notFound(
        'WORK_EXPERIENCE_NOT_FOUND',
        'One or more attached work experiences were not found.',
      );
    }
  }
}

/**
 * Return the published personal Journal showcase (with hydrated PUBLISHED principle links)
 * and PUBLISHED ARTICLE summaries for a given owner via `MemoryCache`.
 */
export async function getPublicJournalForOwner(ownerId: string): Promise<PublicJournalData> {
  const cacheKey = getPublicJournalCacheKey(ownerId);
  const cached = publicJournalCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const [profile, posts] = await Promise.all([
    prisma.journalProfile.findUnique({ where: { ownerId } }),
    prisma.journalPost.findMany({
      where: { ownerId, status: 'PUBLISHED', kind: 'ARTICLE' },
      orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }, { createdAt: 'desc' }],
      omit: { content: true },
      include: JOURNAL_POST_PUBLIC_SUMMARY_INCLUDE,
    }),
  ]);

  let journalProfileDto: JournalProfileDto | null = null;
  if (profile && profile.isPublished) {
    const storedValues = parseStoredJournalValues(profile.valuesJson);
    const linkedPostIds = Array.from(
      new Set(storedValues.map((item) => item.postId).filter((id): id is string => Boolean(id))),
    );

    const linkedPostsById = new Map<string, JournalValueLinkedPost>();
    if (linkedPostIds.length > 0) {
      const linkedRows = await prisma.journalPost.findMany({
        where: {
          ownerId,
          status: 'PUBLISHED',
          id: { in: linkedPostIds },
        },
        select: {
          id: true,
          slug: true,
          title: true,
          readingTimeMinutes: true,
          projectEvidences: {
            where: { project: { status: 'PUBLISHED' } },
            select: { id: true },
          },
          experienceEvidences: {
            where: { workExperience: { status: 'PUBLISHED' } },
            select: { id: true },
          },
        },
      });

      for (const row of linkedRows) {
        linkedPostsById.set(row.id, {
          id: row.id,
          slug: row.slug,
          title: row.title,
          readingTimeMinutes: row.readingTimeMinutes,
          projectEvidenceCount: row.projectEvidences.length,
          experienceEvidenceCount: row.experienceEvidences.length,
        });
      }
    }

    journalProfileDto = mapJournalProfileDto(profile, {
      linkedPostsById,
      publicMode: true,
    });
  }

  const payload: PublicJournalData = {
    journalProfile: journalProfileDto,
    posts: posts.map(mapJournalPostSummaryDto),
  };

  publicJournalCache.set(cacheKey, payload);
  return payload;
}

export async function getPublicJournal(): Promise<PublicJournalData> {
  const ownerId = await resolvePublicOwnerId();
  return getPublicJournalForOwner(ownerId);
}

/**
 * Return a single PUBLISHED Journal post by slug (ARTICLE or PRINCIPLE) for a given owner
 * alongside PUBLISHED evidences, linked principle context, and the next published sibling of the same kind.
 */
export async function getPublicJournalPostBySlugForOwner(
  ownerId: string,
  slug: string,
): Promise<PublicJournalPostDetailData> {
  const [post, profile] = await Promise.all([
    prisma.journalPost.findFirst({
      where: {
        ownerId,
        slug,
        status: 'PUBLISHED',
      },
      include: JOURNAL_POST_DETAIL_INCLUDE_PUBLIC,
    }),
    prisma.journalProfile.findUnique({
      where: { ownerId },
    }),
  ]);

  if (!post) {
    throw AppError.notFound('JOURNAL_POST_NOT_FOUND', 'Journal article not found.');
  }

  const publishedSiblings = await prisma.journalPost.findMany({
    where: { ownerId, status: 'PUBLISHED', kind: post.kind },
    orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }, { createdAt: 'desc' }],
    omit: { content: true },
    include: JOURNAL_POST_PUBLIC_SUMMARY_INCLUDE,
  });

  const currentIdx = publishedSiblings.findIndex((item) => item.id === post.id);
  let nextPostRecord = null;
  if (publishedSiblings.length > 1 && currentIdx >= 0) {
    nextPostRecord = publishedSiblings[(currentIdx + 1) % publishedSiblings.length] ?? null;
  }

  let linkedPrinciple: LinkedPrincipleContext | null = null;
  if (profile && profile.isPublished) {
    const matched = parseStoredJournalValues(profile.valuesJson).find(
      (item) => item.postId === post.id,
    );
    if (matched) {
      linkedPrinciple = {
        code: matched.code,
        title: matched.title,
        description: matched.description,
      };
    }
  }

  return {
    post: mapJournalPostDetailDto(post),
    nextPost: nextPostRecord ? mapJournalPostSummaryDto(nextPostRecord) : null,
    linkedPrinciple,
  };
}

export async function getPublicJournalPostBySlug(
  slug: string,
): Promise<PublicJournalPostDetailData> {
  const ownerId = await resolvePublicOwnerId();
  return getPublicJournalPostBySlugForOwner(ownerId, slug);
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
  const linkedPostIds = Array.from(
    new Set(body.values.map((item) => item.postId).filter((id): id is string => Boolean(id))),
  );
  if (linkedPostIds.length > 0) {
    const ownedCount = await prisma.journalPost.count({
      where: { ownerId, id: { in: linkedPostIds } },
    });
    if (ownedCount !== linkedPostIds.length) {
      throw AppError.notFound(
        'JOURNAL_POST_NOT_FOUND',
        'One or more linked journal posts were not found.',
      );
    }
  }

  const normalizedValues = body.values.map((item) => ({
    code: item.code,
    title: item.title,
    description: item.description,
    postId: item.postId ?? null,
  }));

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
        valuesJson: toJsonInput(normalizedValues),
        futureMarkdown: body.futureMarkdown,
        horizonsJson: toJsonInput(body.horizons),
        isPublished: body.isPublished,
      },
      update: {
        headline: body.headline,
        subheadline: body.subheadline ?? null,
        storyMarkdown: body.storyMarkdown,
        valuesJson: toJsonInput(normalizedValues),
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
    include: JOURNAL_POST_DETAIL_INCLUDE_ADMIN,
  });
  return rows.map(mapJournalPostDetailDto);
}

export async function getAdminJournalPostById(
  ownerId: string,
  id: string,
): Promise<JournalPostDetailDto> {
  const post = await prisma.journalPost.findFirst({
    where: { id, ownerId },
    include: JOURNAL_POST_DETAIL_INCLUDE_ADMIN,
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

  const projectEvidences = body.projectEvidences ?? [];
  const experienceEvidences = body.experienceEvidences ?? [];
  await verifyEvidenceOwnership(ownerId, projectEvidences, experienceEvidences);

  const readingTimeMinutes = computeReadingTimeMinutes(body.content);
  const publishedAt = body.status === 'PUBLISHED' ? new Date() : null;

  let createdDto: JournalPostDetailDto;
  try {
    createdDto = await prisma.$transaction(async (tx) => {
      const created = await tx.journalPost.create({
        data: {
          ownerId,
          kind: body.kind ?? 'ARTICLE',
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
          ...(projectEvidences.length > 0
            ? {
                projectEvidences: {
                  create: projectEvidences.map((item, idx) => ({
                    projectId: item.id,
                    note: normalizeEvidenceNote(item.note),
                    sortOrder: idx,
                  })),
                },
              }
            : {}),
          ...(experienceEvidences.length > 0
            ? {
                experienceEvidences: {
                  create: experienceEvidences.map((item, idx) => ({
                    workExperienceId: item.id,
                    note: normalizeEvidenceNote(item.note),
                    sortOrder: idx,
                  })),
                },
              }
            : {}),
        },
        include: JOURNAL_POST_DETAIL_INCLUDE_ADMIN,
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
        summary: `Created journal ${created.kind === 'PRINCIPLE' ? 'principle proof' : 'post'} "${created.title}" (${created.status})`,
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
    include: JOURNAL_POST_DETAIL_INCLUDE_ADMIN,
  });

  if (!existing) {
    throw AppError.notFound('JOURNAL_POST_NOT_FOUND', 'Journal article not found.');
  }

  if (body.coverImageId) {
    await verifyMediaAssetsBeforeTx(ownerId, [
      { id: body.coverImageId, allowedPurposes: ['JOURNAL_COVER'] },
    ]);
  }

  await verifyEvidenceOwnership(ownerId, body.projectEvidences, body.experienceEvidences);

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
          ...(body.kind !== undefined ? { kind: body.kind } : {}),
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.slug !== undefined ? { slug: body.slug } : {}),
          ...(body.excerpt !== undefined ? { excerpt: body.excerpt } : {}),
          ...(body.content !== undefined ? { content: body.content, readingTimeMinutes } : {}),
          ...(body.category !== undefined ? { category: body.category } : {}),
          ...(body.coverImageId !== undefined ? { coverImageId: body.coverImageId } : {}),
          ...(body.featured !== undefined ? { featured: body.featured } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          publishedAt: nextPublishedAt,
          ...(body.projectEvidences !== undefined
            ? {
                projectEvidences: {
                  deleteMany: {},
                  create: body.projectEvidences.map((item, idx) => ({
                    projectId: item.id,
                    note: normalizeEvidenceNote(item.note),
                    sortOrder: idx,
                  })),
                },
              }
            : {}),
          ...(body.experienceEvidences !== undefined
            ? {
                experienceEvidences: {
                  deleteMany: {},
                  create: body.experienceEvidences.map((item, idx) => ({
                    workExperienceId: item.id,
                    note: normalizeEvidenceNote(item.note),
                    sortOrder: idx,
                  })),
                },
              }
            : {}),
        },
        include: JOURNAL_POST_DETAIL_INCLUDE_ADMIN,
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
      include: JOURNAL_POST_DETAIL_INCLUDE_ADMIN,
    });

    if (!existing) {
      throw AppError.notFound('JOURNAL_POST_NOT_FOUND', 'Journal article not found.');
    }

    const beforeDto = mapJournalPostDetailDto(existing);

    await tx.journalPost.delete({
      where: { id: existing.id },
    });

    const profile = await tx.journalProfile.findUnique({ where: { ownerId } });
    if (profile) {
      const storedValues = parseStoredJournalValues(profile.valuesJson);
      if (storedValues.some((item) => item.postId === existing.id)) {
        const cleanedValues = storedValues.map((item) =>
          item.postId === existing.id ? { ...item, postId: null } : item,
        );
        await tx.journalProfile.update({
          where: { ownerId },
          data: { valuesJson: toJsonInput(cleanedValues) },
        });
      }
    }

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
