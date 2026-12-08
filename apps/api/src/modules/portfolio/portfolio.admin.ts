import {
  CreateCertificationBodySchema,
  CreateEducationBodySchema,
  CreateProjectBodySchema,
  CreateSkillBodySchema,
  CreateWorkExperienceBodySchema,
  ListPortfolioRevisionsQuerySchema,
  UpdateCertificationBodySchema,
  UpdateEducationBodySchema,
  UpdateProfileBodySchema,
  UpdateProjectBodySchema,
  UpdateSkillBodySchema,
  UpdateWorkExperienceBodySchema,
  UuidParamSchema,
  type CertificationDto,
  type CreateCertificationBody,
  type CreateEducationBody,
  type CreateProjectBody,
  type CreateSkillBody,
  type CreateWorkExperienceBody,
  type EducationDto,
  type ListPortfolioRevisionsQuery,
  type PortfolioRevisionDto,
  type ProfileDto,
  type ProjectDto,
  type SkillDto,
  type UpdateCertificationBody,
  type UpdateEducationBody,
  type UpdateProfileBody,
  type UpdateProjectBody,
  type UpdateSkillBody,
  type UpdateWorkExperienceBody,
  type UuidParam,
  type WorkExperienceDto,
} from '@tara/contracts';
import { Router } from 'express';
import type { Prisma } from '../../generated/prisma/client.js';
import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/app-error.js';
import { csrfOriginCheck } from '../../shared/middleware/csrf-origin.js';
import { requireAuth } from '../../shared/middleware/require-auth.js';
import { validateRequest } from '../../shared/middleware/validate-request.js';
import { sendSuccess } from '../../shared/types/api.js';
import {
  cleanupRemovedMediaObjectsAfterCommit,
  finalizeMediaAttachmentsInTx,
  verifyMediaAssetsBeforeTx,
  type MediaAssetRequirement,
} from './media-attachment.js';
import { invalidatePublicPortfolioCache } from './portfolio.cache.js';
import {
  CERTIFICATION_WITH_IMAGE_INCLUDE,
  mapCertificationDto,
  mapEducationDto,
  mapProfileDto,
  mapProjectDto,
  mapSkillDto,
  mapWorkExperienceDto,
  PROFILE_WITH_AVATAR_INCLUDE,
  PROJECT_WITH_MEDIA_INCLUDE,
} from './portfolio.mappers.js';
import {
  listPortfolioRevisions,
  recordPortfolioRevision,
  resolveUpdateAction,
} from './revision.service.js';

function assertValidPeriodDates(
  startDate: Date,
  endDate: Date | null,
  isCurrent: boolean,
): void {
  if (isCurrent && endDate !== null) {
    throw AppError.badRequest('VALIDATION_ERROR', 'Request validation failed.', [
      {
        location: 'body',
        path: 'endDate',
        message: 'endDate must be null or omitted when isCurrent is true.',
      },
    ]);
  }

  if (endDate && endDate.getTime() < startDate.getTime()) {
    throw AppError.badRequest('VALIDATION_ERROR', 'Request validation failed.', [
      {
        location: 'body',
        path: 'endDate',
        message: 'endDate must be on or after startDate.',
      },
    ]);
  }
}

function assertValidCertificationDates(issueDate: Date, expiryDate: Date | null): void {
  if (expiryDate && expiryDate.getTime() < issueDate.getTime()) {
    throw AppError.badRequest('VALIDATION_ERROR', 'Request validation failed.', [
      {
        location: 'body',
        path: 'expiryDate',
        message: 'expiryDate must be on or after issueDate.',
      },
    ]);
  }
}

function buildProjectMediaRequirements(input: {
  thumbnailId?: string | null;
  videoThumbnailId?: string | null;
  gallery?: Array<{ mediaAssetId: string }>;
}): MediaAssetRequirement[] {
  const requirements: MediaAssetRequirement[] = [];
  if (input.thumbnailId) {
    requirements.push({
      id: input.thumbnailId,
      allowedPurposes: ['PROJECT_THUMBNAIL'],
    });
  }
  if (input.videoThumbnailId) {
    requirements.push({
      id: input.videoThumbnailId,
      allowedPurposes: ['VIDEO_THUMBNAIL'],
    });
  }
  for (const item of input.gallery ?? []) {
    requirements.push({
      id: item.mediaAssetId,
      allowedPurposes: ['PROJECT_GALLERY'],
    });
  }
  return requirements;
}

async function runPortfolioMutation<T>(
  ownerId: string,
  fn: (
    tx: Prisma.TransactionClient,
  ) => Promise<{ result: T; removedStorageKeys?: string[] }>,
): Promise<T> {
  const { result, removedStorageKeys = [] } = await prisma.$transaction(fn);
  await cleanupRemovedMediaObjectsAfterCommit(removedStorageKeys);
  invalidatePublicPortfolioCache(ownerId);
  return result;
}

export const adminPortfolioRouter = Router();

adminPortfolioRouter.use(requireAuth);

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

adminPortfolioRouter.get('/profile', async (req, res) => {
  const ownerId = req.auth!.ownerId;
  const profile = await prisma.profile.findUnique({
    where: { ownerId },
    include: PROFILE_WITH_AVATAR_INCLUDE,
  });

  if (!profile) {
    throw AppError.notFound('PROFILE_NOT_FOUND', 'Owner profile not found.');
  }

  sendSuccess<ProfileDto>(res, mapProfileDto(profile));
});

adminPortfolioRouter.put(
  '/profile',
  csrfOriginCheck,
  validateRequest({ body: UpdateProfileBodySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const body = req.validated!.body as UpdateProfileBody;

    if (body.avatarId) {
      await verifyMediaAssetsBeforeTx(ownerId, [
        { id: body.avatarId, allowedPurposes: ['AVATAR'] },
      ]);
    }

    const dto = await runPortfolioMutation(ownerId, async (tx) => {
      const existing = await tx.profile.findUnique({
        where: { ownerId },
        include: PROFILE_WITH_AVATAR_INCLUDE,
      });

      const beforeDto = existing ? mapProfileDto(existing) : null;

      const saved = existing
        ? await tx.profile.update({
            where: { ownerId },
            data: {
              fullName: body.fullName,
              ...(body.nickname !== undefined ? { nickname: body.nickname } : {}),
              headline: body.headline,
              bioShort: body.bioShort,
              bioLong: body.bioLong,
              ...(body.location !== undefined ? { location: body.location } : {}),
              ...(body.openToWork !== undefined ? { openToWork: body.openToWork } : {}),
              ...(body.contactEmail !== undefined ? { contactEmail: body.contactEmail } : {}),
              ...(body.socialLinks !== undefined ? { socialLinks: body.socialLinks } : {}),
              ...(body.defaultLocale !== undefined
                ? { defaultLocale: body.defaultLocale }
                : {}),
              ...(body.avatarId !== undefined ? { avatarId: body.avatarId } : {}),
            },
            include: PROFILE_WITH_AVATAR_INCLUDE,
          })
        : await tx.profile.create({
            data: {
              ownerId,
              fullName: body.fullName,
              nickname: body.nickname ?? null,
              headline: body.headline,
              bioShort: body.bioShort,
              bioLong: body.bioLong,
              location: body.location ?? null,
              openToWork: body.openToWork ?? true,
              contactEmail: body.contactEmail ?? null,
              socialLinks: body.socialLinks ?? {},
              defaultLocale: body.defaultLocale ?? 'en',
              avatarId: body.avatarId ?? null,
            },
            include: PROFILE_WITH_AVATAR_INCLUDE,
          });

      const candidateCleanupIds =
        existing?.avatarId &&
        body.avatarId !== undefined &&
        body.avatarId !== existing.avatarId
          ? [existing.avatarId]
          : [];

      const removedStorageKeys = await finalizeMediaAttachmentsInTx(tx, ownerId, {
        attachIds: [saved.avatarId],
        candidateCleanupIds,
      });

      const afterDto = mapProfileDto(saved);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'PROFILE',
        entityId: saved.id,
        action: existing ? 'UPDATED' : 'CREATED',
        summary: existing ? `Updated profile "${saved.fullName}"` : `Created profile "${saved.fullName}"`,
        beforeJson: beforeDto,
        afterJson: afterDto,
      });

      return { result: afterDto, removedStorageKeys };
    });

    sendSuccess<ProfileDto>(res, dto);
  },
);

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

adminPortfolioRouter.get('/skills', async (req, res) => {
  const ownerId = req.auth!.ownerId;
  const rows = await prisma.skill.findMany({
    where: { ownerId },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  sendSuccess<SkillDto[]>(res, rows.map(mapSkillDto));
});

adminPortfolioRouter.post(
  '/skills',
  csrfOriginCheck,
  validateRequest({ body: CreateSkillBodySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const body = req.validated!.body as CreateSkillBody;

    const dto = await runPortfolioMutation(ownerId, async (tx) => {
      const created = await tx.skill.create({
        data: {
          ownerId,
          name: body.name,
          category: body.category,
          proficiency: body.proficiency,
          status: body.status,
          sortOrder: body.sortOrder,
        },
      });

      const afterDto = mapSkillDto(created);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'SKILL',
        entityId: created.id,
        action: 'CREATED',
        summary: `Created skill "${created.name}"`,
        beforeJson: null,
        afterJson: afterDto,
      });

      return { result: afterDto };
    });

    sendSuccess<SkillDto>(res, dto, 201);
  },
);

adminPortfolioRouter.patch(
  '/skills/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema, body: UpdateSkillBodySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const { id } = req.validated!.params as UuidParam;
    const body = req.validated!.body as UpdateSkillBody;

    const dto = await runPortfolioMutation(ownerId, async (tx) => {
      const existing = await tx.skill.findFirst({ where: { id, ownerId } });
      if (!existing) {
        throw AppError.notFound('NOT_FOUND', 'Skill not found.');
      }

      const beforeDto = mapSkillDto(existing);
      const updated = await tx.skill.update({
        where: { id: existing.id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.category !== undefined ? { category: body.category } : {}),
          ...(body.proficiency !== undefined ? { proficiency: body.proficiency } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
        },
      });

      const afterDto = mapSkillDto(updated);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'SKILL',
        entityId: updated.id,
        action: resolveUpdateAction('SKILL', beforeDto, afterDto),
        summary: `Updated skill "${updated.name}"`,
        beforeJson: beforeDto,
        afterJson: afterDto,
      });

      return { result: afterDto };
    });

    sendSuccess<SkillDto>(res, dto);
  },
);

adminPortfolioRouter.delete(
  '/skills/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const { id } = req.validated!.params as UuidParam;

    await runPortfolioMutation(ownerId, async (tx) => {
      const existing = await tx.skill.findFirst({ where: { id, ownerId } });
      if (!existing) {
        throw AppError.notFound('NOT_FOUND', 'Skill not found.');
      }

      const beforeDto = mapSkillDto(existing);
      await tx.skill.delete({ where: { id: existing.id } });

      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'SKILL',
        entityId: existing.id,
        action: 'DELETED',
        summary: `Deleted skill "${existing.name}"`,
        beforeJson: beforeDto,
        afterJson: null,
      });

      return { result: undefined };
    });

    res.status(204).send();
  },
);

// ---------------------------------------------------------------------------
// Work Experiences
// ---------------------------------------------------------------------------

adminPortfolioRouter.get('/experiences', async (req, res) => {
  const ownerId = req.auth!.ownerId;
  const rows = await prisma.workExperience.findMany({
    where: { ownerId },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  sendSuccess<WorkExperienceDto[]>(res, rows.map(mapWorkExperienceDto));
});

adminPortfolioRouter.post(
  '/experiences',
  csrfOriginCheck,
  validateRequest({ body: CreateWorkExperienceBodySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const body = req.validated!.body as CreateWorkExperienceBody;

    const dto = await runPortfolioMutation(ownerId, async (tx) => {
      const created = await tx.workExperience.create({
        data: {
          ownerId,
          company: body.company,
          role: body.role,
          location: body.location ?? null,
          workMode: body.workMode ?? null,
          startDate: new Date(body.startDate),
          endDate: body.isCurrent ? null : body.endDate ? new Date(body.endDate) : null,
          isCurrent: body.isCurrent,
          summary: body.summary,
          achievements: body.achievements,
          techStack: body.techStack,
          status: body.status,
          sortOrder: body.sortOrder,
        },
      });

      const afterDto = mapWorkExperienceDto(created);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'WORK_EXPERIENCE',
        entityId: created.id,
        action: 'CREATED',
        summary: `Created work experience "${created.role} at ${created.company}"`,
        beforeJson: null,
        afterJson: afterDto,
      });

      return { result: afterDto };
    });

    sendSuccess<WorkExperienceDto>(res, dto, 201);
  },
);

adminPortfolioRouter.patch(
  '/experiences/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema, body: UpdateWorkExperienceBodySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const { id } = req.validated!.params as UuidParam;
    const body = req.validated!.body as UpdateWorkExperienceBody;

    const dto = await runPortfolioMutation(ownerId, async (tx) => {
      const existing = await tx.workExperience.findFirst({ where: { id, ownerId } });
      if (!existing) {
        throw AppError.notFound('NOT_FOUND', 'Work experience not found.');
      }

      const nextIsCurrent = body.isCurrent ?? existing.isCurrent;
      const nextStartDate = body.startDate ? new Date(body.startDate) : existing.startDate;
      const nextEndDate =
        body.endDate !== undefined
          ? body.endDate
            ? new Date(body.endDate)
            : null
          : body.isCurrent === true
            ? null
            : existing.endDate;

      assertValidPeriodDates(nextStartDate, nextEndDate, nextIsCurrent);

      const beforeDto = mapWorkExperienceDto(existing);
      const updated = await tx.workExperience.update({
        where: { id: existing.id },
        data: {
          ...(body.company !== undefined ? { company: body.company } : {}),
          ...(body.role !== undefined ? { role: body.role } : {}),
          ...(body.location !== undefined ? { location: body.location } : {}),
          ...(body.workMode !== undefined ? { workMode: body.workMode } : {}),
          startDate: nextStartDate,
          endDate: nextEndDate,
          isCurrent: nextIsCurrent,
          ...(body.summary !== undefined ? { summary: body.summary } : {}),
          ...(body.achievements !== undefined ? { achievements: body.achievements } : {}),
          ...(body.techStack !== undefined ? { techStack: body.techStack } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
        },
      });

      const afterDto = mapWorkExperienceDto(updated);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'WORK_EXPERIENCE',
        entityId: updated.id,
        action: resolveUpdateAction('WORK_EXPERIENCE', beforeDto, afterDto),
        summary: `Updated work experience "${updated.role} at ${updated.company}"`,
        beforeJson: beforeDto,
        afterJson: afterDto,
      });

      return { result: afterDto };
    });

    sendSuccess<WorkExperienceDto>(res, dto);
  },
);

adminPortfolioRouter.delete(
  '/experiences/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const { id } = req.validated!.params as UuidParam;

    await runPortfolioMutation(ownerId, async (tx) => {
      const existing = await tx.workExperience.findFirst({ where: { id, ownerId } });
      if (!existing) {
        throw AppError.notFound('NOT_FOUND', 'Work experience not found.');
      }

      const beforeDto = mapWorkExperienceDto(existing);
      await tx.workExperience.delete({ where: { id: existing.id } });

      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'WORK_EXPERIENCE',
        entityId: existing.id,
        action: 'DELETED',
        summary: `Deleted work experience "${existing.role} at ${existing.company}"`,
        beforeJson: beforeDto,
        afterJson: null,
      });

      return { result: undefined };
    });

    res.status(204).send();
  },
);

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

adminPortfolioRouter.get('/projects', async (req, res) => {
  const ownerId = req.auth!.ownerId;
  const rows = await prisma.project.findMany({
    where: { ownerId },
    orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: PROJECT_WITH_MEDIA_INCLUDE,
  });
  sendSuccess<ProjectDto[]>(res, rows.map(mapProjectDto));
});

adminPortfolioRouter.get(
  '/projects/:id',
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const { id } = req.validated!.params as UuidParam;
    const project = await prisma.project.findFirst({
      where: { id, ownerId },
      include: PROJECT_WITH_MEDIA_INCLUDE,
    });

    if (!project) {
      throw AppError.notFound('NOT_FOUND', 'Project not found.');
    }

    sendSuccess<ProjectDto>(res, mapProjectDto(project));
  },
);

adminPortfolioRouter.post(
  '/projects',
  csrfOriginCheck,
  validateRequest({ body: CreateProjectBodySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const body = req.validated!.body as CreateProjectBody;

    await verifyMediaAssetsBeforeTx(ownerId, buildProjectMediaRequirements(body));

    const dto = await runPortfolioMutation(ownerId, async (tx) => {
      const created = await tx.project.create({
        data: {
          ownerId,
          title: body.title,
          slug: body.slug,
          summary: body.summary,
          description: body.description,
          role: body.role ?? null,
          techStack: body.techStack,
          repoUrl: body.repoUrl ?? null,
          liveUrl: body.liveUrl ?? null,
          videoUrl: body.videoUrl ?? null,
          thumbnailId: body.thumbnailId ?? null,
          videoThumbnailId: body.videoThumbnailId ?? null,
          featured: body.featured,
          status: body.status,
          sortOrder: body.sortOrder,
          ...(body.gallery && body.gallery.length > 0
            ? {
                gallery: {
                  create: body.gallery.map((item) => ({
                    mediaAssetId: item.mediaAssetId,
                    caption: item.caption ?? null,
                    sortOrder: item.sortOrder,
                  })),
                },
              }
            : {}),
        },
        include: PROJECT_WITH_MEDIA_INCLUDE,
      });

      const attachIds = [
        created.thumbnailId,
        created.videoThumbnailId,
        ...created.gallery.map((item) => item.mediaAssetId),
      ];

      const removedStorageKeys = await finalizeMediaAttachmentsInTx(tx, ownerId, {
        attachIds,
      });

      const afterDto = mapProjectDto(created);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'PROJECT',
        entityId: created.id,
        action: 'CREATED',
        summary: `Created project "${created.title}"`,
        beforeJson: null,
        afterJson: afterDto,
      });

      return { result: afterDto, removedStorageKeys };
    });

    sendSuccess<ProjectDto>(res, dto, 201);
  },
);

adminPortfolioRouter.patch(
  '/projects/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema, body: UpdateProjectBodySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const { id } = req.validated!.params as UuidParam;
    const body = req.validated!.body as UpdateProjectBody;

    await verifyMediaAssetsBeforeTx(ownerId, buildProjectMediaRequirements(body));

    const dto = await runPortfolioMutation(ownerId, async (tx) => {
      const existing = await tx.project.findFirst({
        where: { id, ownerId },
        include: PROJECT_WITH_MEDIA_INCLUDE,
      });
      if (!existing) {
        throw AppError.notFound('NOT_FOUND', 'Project not found.');
      }

      const beforeDto = mapProjectDto(existing);

      if (body.gallery !== undefined) {
        await tx.projectMedia.deleteMany({ where: { projectId: existing.id } });
        if (body.gallery.length > 0) {
          await tx.projectMedia.createMany({
            data: body.gallery.map((item) => ({
              projectId: existing.id,
              mediaAssetId: item.mediaAssetId,
              caption: item.caption ?? null,
              sortOrder: item.sortOrder,
            })),
          });
        }
      }

      const updated = await tx.project.update({
        where: { id: existing.id },
        data: {
          ...(body.title !== undefined ? { title: body.title } : {}),
          ...(body.slug !== undefined ? { slug: body.slug } : {}),
          ...(body.summary !== undefined ? { summary: body.summary } : {}),
          ...(body.description !== undefined ? { description: body.description } : {}),
          ...(body.role !== undefined ? { role: body.role } : {}),
          ...(body.techStack !== undefined ? { techStack: body.techStack } : {}),
          ...(body.repoUrl !== undefined ? { repoUrl: body.repoUrl } : {}),
          ...(body.liveUrl !== undefined ? { liveUrl: body.liveUrl } : {}),
          ...(body.videoUrl !== undefined ? { videoUrl: body.videoUrl } : {}),
          ...(body.thumbnailId !== undefined ? { thumbnailId: body.thumbnailId } : {}),
          ...(body.videoThumbnailId !== undefined
            ? { videoThumbnailId: body.videoThumbnailId }
            : {}),
          ...(body.featured !== undefined ? { featured: body.featured } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
        },
        include: PROJECT_WITH_MEDIA_INCLUDE,
      });

      const nextMediaIds = new Set(
        [
          updated.thumbnailId,
          updated.videoThumbnailId,
          ...updated.gallery.map((item) => item.mediaAssetId),
        ].filter((mediaId): mediaId is string => Boolean(mediaId)),
      );

      const previousMediaIds = [
        existing.thumbnailId,
        existing.videoThumbnailId,
        ...existing.gallery.map((item) => item.mediaAssetId),
      ]
        .filter((mediaId): mediaId is string => Boolean(mediaId))
        .filter((mediaId) => !nextMediaIds.has(mediaId));

      const removedStorageKeys = await finalizeMediaAttachmentsInTx(tx, ownerId, {
        attachIds: Array.from(nextMediaIds),
        candidateCleanupIds: previousMediaIds,
      });

      const afterDto = mapProjectDto(updated);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'PROJECT',
        entityId: updated.id,
        action: resolveUpdateAction('PROJECT', beforeDto, afterDto),
        summary: `Updated project "${updated.title}"`,
        beforeJson: beforeDto,
        afterJson: afterDto,
      });

      return { result: afterDto, removedStorageKeys };
    });

    sendSuccess<ProjectDto>(res, dto);
  },
);

adminPortfolioRouter.delete(
  '/projects/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const { id } = req.validated!.params as UuidParam;

    await runPortfolioMutation(ownerId, async (tx) => {
      const existing = await tx.project.findFirst({
        where: { id, ownerId },
        include: PROJECT_WITH_MEDIA_INCLUDE,
      });
      if (!existing) {
        throw AppError.notFound('NOT_FOUND', 'Project not found.');
      }

      const beforeDto = mapProjectDto(existing);
      const candidateCleanupIds = [
        existing.thumbnailId,
        existing.videoThumbnailId,
        ...existing.gallery.map((item) => item.mediaAssetId),
      ];

      await tx.project.delete({ where: { id: existing.id } });

      const removedStorageKeys = await finalizeMediaAttachmentsInTx(tx, ownerId, {
        candidateCleanupIds,
      });

      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'PROJECT',
        entityId: existing.id,
        action: 'DELETED',
        summary: `Deleted project "${existing.title}"`,
        beforeJson: beforeDto,
        afterJson: null,
      });

      return { result: undefined, removedStorageKeys };
    });

    res.status(204).send();
  },
);

// ---------------------------------------------------------------------------
// Education
// ---------------------------------------------------------------------------

adminPortfolioRouter.get('/education', async (req, res) => {
  const ownerId = req.auth!.ownerId;
  const rows = await prisma.education.findMany({
    where: { ownerId },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  });
  sendSuccess<EducationDto[]>(res, rows.map(mapEducationDto));
});

adminPortfolioRouter.post(
  '/education',
  csrfOriginCheck,
  validateRequest({ body: CreateEducationBodySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const body = req.validated!.body as CreateEducationBody;

    const dto = await runPortfolioMutation(ownerId, async (tx) => {
      const created = await tx.education.create({
        data: {
          ownerId,
          institution: body.institution,
          degree: body.degree,
          fieldOfStudy: body.fieldOfStudy ?? null,
          startDate: new Date(body.startDate),
          endDate: body.isCurrent ? null : body.endDate ? new Date(body.endDate) : null,
          isCurrent: body.isCurrent,
          highlights: body.highlights,
          status: body.status,
          sortOrder: body.sortOrder,
        },
      });

      const afterDto = mapEducationDto(created);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'EDUCATION',
        entityId: created.id,
        action: 'CREATED',
        summary: `Created education "${created.degree} at ${created.institution}"`,
        beforeJson: null,
        afterJson: afterDto,
      });

      return { result: afterDto };
    });

    sendSuccess<EducationDto>(res, dto, 201);
  },
);

adminPortfolioRouter.patch(
  '/education/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema, body: UpdateEducationBodySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const { id } = req.validated!.params as UuidParam;
    const body = req.validated!.body as UpdateEducationBody;

    const dto = await runPortfolioMutation(ownerId, async (tx) => {
      const existing = await tx.education.findFirst({ where: { id, ownerId } });
      if (!existing) {
        throw AppError.notFound('NOT_FOUND', 'Education entry not found.');
      }

      const nextIsCurrent = body.isCurrent ?? existing.isCurrent;
      const nextStartDate = body.startDate ? new Date(body.startDate) : existing.startDate;
      const nextEndDate =
        body.endDate !== undefined
          ? body.endDate
            ? new Date(body.endDate)
            : null
          : body.isCurrent === true
            ? null
            : existing.endDate;

      assertValidPeriodDates(nextStartDate, nextEndDate, nextIsCurrent);

      const beforeDto = mapEducationDto(existing);
      const updated = await tx.education.update({
        where: { id: existing.id },
        data: {
          ...(body.institution !== undefined ? { institution: body.institution } : {}),
          ...(body.degree !== undefined ? { degree: body.degree } : {}),
          ...(body.fieldOfStudy !== undefined ? { fieldOfStudy: body.fieldOfStudy } : {}),
          startDate: nextStartDate,
          endDate: nextEndDate,
          isCurrent: nextIsCurrent,
          ...(body.highlights !== undefined ? { highlights: body.highlights } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
        },
      });

      const afterDto = mapEducationDto(updated);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'EDUCATION',
        entityId: updated.id,
        action: resolveUpdateAction('EDUCATION', beforeDto, afterDto),
        summary: `Updated education "${updated.degree} at ${updated.institution}"`,
        beforeJson: beforeDto,
        afterJson: afterDto,
      });

      return { result: afterDto };
    });

    sendSuccess<EducationDto>(res, dto);
  },
);

adminPortfolioRouter.delete(
  '/education/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const { id } = req.validated!.params as UuidParam;

    await runPortfolioMutation(ownerId, async (tx) => {
      const existing = await tx.education.findFirst({ where: { id, ownerId } });
      if (!existing) {
        throw AppError.notFound('NOT_FOUND', 'Education entry not found.');
      }

      const beforeDto = mapEducationDto(existing);
      await tx.education.delete({ where: { id: existing.id } });

      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'EDUCATION',
        entityId: existing.id,
        action: 'DELETED',
        summary: `Deleted education "${existing.degree} at ${existing.institution}"`,
        beforeJson: beforeDto,
        afterJson: null,
      });

      return { result: undefined };
    });

    res.status(204).send();
  },
);

// ---------------------------------------------------------------------------
// Certifications
// ---------------------------------------------------------------------------

adminPortfolioRouter.get('/certifications', async (req, res) => {
  const ownerId = req.auth!.ownerId;
  const rows = await prisma.certification.findMany({
    where: { ownerId },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: CERTIFICATION_WITH_IMAGE_INCLUDE,
  });
  sendSuccess<CertificationDto[]>(res, rows.map(mapCertificationDto));
});

adminPortfolioRouter.post(
  '/certifications',
  csrfOriginCheck,
  validateRequest({ body: CreateCertificationBodySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const body = req.validated!.body as CreateCertificationBody;

    if (body.imageId) {
      await verifyMediaAssetsBeforeTx(ownerId, [
        { id: body.imageId, allowedPurposes: ['CERTIFICATION_IMAGE'] },
      ]);
    }

    const dto = await runPortfolioMutation(ownerId, async (tx) => {
      const created = await tx.certification.create({
        data: {
          ownerId,
          name: body.name,
          issuer: body.issuer,
          issueDate: new Date(body.issueDate),
          expiryDate: body.expiryDate ? new Date(body.expiryDate) : null,
          credentialId: body.credentialId ?? null,
          credentialUrl: body.credentialUrl ?? null,
          imageId: body.imageId ?? null,
          status: body.status,
          sortOrder: body.sortOrder,
        },
        include: CERTIFICATION_WITH_IMAGE_INCLUDE,
      });

      const removedStorageKeys = await finalizeMediaAttachmentsInTx(tx, ownerId, {
        attachIds: [created.imageId],
      });

      const afterDto = mapCertificationDto(created);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'CERTIFICATION',
        entityId: created.id,
        action: 'CREATED',
        summary: `Created certification "${created.name}"`,
        beforeJson: null,
        afterJson: afterDto,
      });

      return { result: afterDto, removedStorageKeys };
    });

    sendSuccess<CertificationDto>(res, dto, 201);
  },
);

adminPortfolioRouter.patch(
  '/certifications/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema, body: UpdateCertificationBodySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const { id } = req.validated!.params as UuidParam;
    const body = req.validated!.body as UpdateCertificationBody;

    if (body.imageId) {
      await verifyMediaAssetsBeforeTx(ownerId, [
        { id: body.imageId, allowedPurposes: ['CERTIFICATION_IMAGE'] },
      ]);
    }

    const dto = await runPortfolioMutation(ownerId, async (tx) => {
      const existing = await tx.certification.findFirst({
        where: { id, ownerId },
        include: CERTIFICATION_WITH_IMAGE_INCLUDE,
      });
      if (!existing) {
        throw AppError.notFound('NOT_FOUND', 'Certification not found.');
      }

      const nextIssueDate = body.issueDate ? new Date(body.issueDate) : existing.issueDate;
      const nextExpiryDate =
        body.expiryDate !== undefined
          ? body.expiryDate
            ? new Date(body.expiryDate)
            : null
          : existing.expiryDate;

      assertValidCertificationDates(nextIssueDate, nextExpiryDate);

      const beforeDto = mapCertificationDto(existing);
      const updated = await tx.certification.update({
        where: { id: existing.id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.issuer !== undefined ? { issuer: body.issuer } : {}),
          issueDate: nextIssueDate,
          expiryDate: nextExpiryDate,
          ...(body.credentialId !== undefined ? { credentialId: body.credentialId } : {}),
          ...(body.credentialUrl !== undefined ? { credentialUrl: body.credentialUrl } : {}),
          ...(body.imageId !== undefined ? { imageId: body.imageId } : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder } : {}),
        },
        include: CERTIFICATION_WITH_IMAGE_INCLUDE,
      });

      const candidateCleanupIds =
        existing.imageId &&
        body.imageId !== undefined &&
        body.imageId !== existing.imageId
          ? [existing.imageId]
          : [];

      const removedStorageKeys = await finalizeMediaAttachmentsInTx(tx, ownerId, {
        attachIds: [updated.imageId],
        candidateCleanupIds,
      });

      const afterDto = mapCertificationDto(updated);
      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'CERTIFICATION',
        entityId: updated.id,
        action: resolveUpdateAction('CERTIFICATION', beforeDto, afterDto),
        summary: `Updated certification "${updated.name}"`,
        beforeJson: beforeDto,
        afterJson: afterDto,
      });

      return { result: afterDto, removedStorageKeys };
    });

    sendSuccess<CertificationDto>(res, dto);
  },
);

adminPortfolioRouter.delete(
  '/certifications/:id',
  csrfOriginCheck,
  validateRequest({ params: UuidParamSchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const { id } = req.validated!.params as UuidParam;

    await runPortfolioMutation(ownerId, async (tx) => {
      const existing = await tx.certification.findFirst({
        where: { id, ownerId },
        include: CERTIFICATION_WITH_IMAGE_INCLUDE,
      });
      if (!existing) {
        throw AppError.notFound('NOT_FOUND', 'Certification not found.');
      }

      const beforeDto = mapCertificationDto(existing);
      await tx.certification.delete({ where: { id: existing.id } });

      const removedStorageKeys = await finalizeMediaAttachmentsInTx(tx, ownerId, {
        candidateCleanupIds: [existing.imageId],
      });

      await recordPortfolioRevision(tx, {
        ownerId,
        entityType: 'CERTIFICATION',
        entityId: existing.id,
        action: 'DELETED',
        summary: `Deleted certification "${existing.name}"`,
        beforeJson: beforeDto,
        afterJson: null,
      });

      return { result: undefined, removedStorageKeys };
    });

    res.status(204).send();
  },
);

// ---------------------------------------------------------------------------
// Revisions (Append-Only Audit History)
// ---------------------------------------------------------------------------

adminPortfolioRouter.get(
  '/portfolio/revisions',
  validateRequest({ query: ListPortfolioRevisionsQuerySchema }),
  async (req, res) => {
    const ownerId = req.auth!.ownerId;
    const query = req.validated!.query as ListPortfolioRevisionsQuery;
    const { items, meta } = await listPortfolioRevisions(ownerId, query);
    sendSuccess<PortfolioRevisionDto[]>(res, items, 200, meta);
  },
);
