import {
  ProjectSlugParamSchema,
  type ProjectSlugParam,
  type PublicPortfolioData,
  type PublicProjectDetailData,
} from '@tara/contracts';
import { Router } from 'express';
import { prisma } from '../../shared/db/prisma.js';
import { AppError } from '../../shared/errors/app-error.js';
import { validateRequest } from '../../shared/middleware/validate-request.js';
import { sendSuccess } from '../../shared/types/api.js';
import { getPublicPortfolioCacheKey, publicPortfolioCache } from './portfolio.cache.js';
import {
  CERTIFICATION_WITH_IMAGE_INCLUDE,
  EDUCATION_WITH_LOGO_INCLUDE,
  mapCertificationDto,
  mapEducationDto,
  mapProfileDto,
  mapProjectDto,
  mapSkillDto,
  mapWorkExperienceDto,
  PROFILE_WITH_AVATAR_INCLUDE,
  PROJECT_WITH_MEDIA_INCLUDE,
} from './portfolio.mappers.js';

/**
 * Resolve the active V1 single-owner account (`ownerId`-scoped internally for future `/u/:slug` SaaS).
 */
export async function resolvePublicOwnerId(): Promise<string> {
  const owner = await prisma.user.findFirst({
    where: {
      role: 'OWNER',
      isActive: true,
    },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });

  if (!owner) {
    throw AppError.notFound('PROFILE_NOT_FOUND', 'Public portfolio profile not found.');
  }

  return owner.id;
}

/**
 * Return the full PUBLISHED portfolio payload via `MemoryCache` (5m TTL, invalidated on Admin writes).
 */
export async function getPublicPortfolio(): Promise<PublicPortfolioData> {
  const ownerId = await resolvePublicOwnerId();
  const cacheKey = getPublicPortfolioCacheKey(ownerId);
  const cached = publicPortfolioCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const [profile, skills, experiences, projects, education, certifications] =
    await Promise.all([
      prisma.profile.findUnique({
        where: { ownerId },
        include: PROFILE_WITH_AVATAR_INCLUDE,
      }),
      prisma.skill.findMany({
        where: { ownerId, status: 'PUBLISHED' },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      prisma.workExperience.findMany({
        where: { ownerId, status: 'PUBLISHED' },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      prisma.project.findMany({
        where: { ownerId, status: 'PUBLISHED' },
        orderBy: [{ featured: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: PROJECT_WITH_MEDIA_INCLUDE,
      }),
      prisma.education.findMany({
        where: { ownerId, status: 'PUBLISHED' },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: EDUCATION_WITH_LOGO_INCLUDE,
      }),
      prisma.certification.findMany({
        where: { ownerId, status: 'PUBLISHED' },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        include: CERTIFICATION_WITH_IMAGE_INCLUDE,
      }),
    ]);

  if (!profile) {
    throw AppError.notFound('PROFILE_NOT_FOUND', 'Public portfolio profile not found.');
  }

  const payload: PublicPortfolioData = {
    profile: mapProfileDto(profile),
    skills: skills.map(mapSkillDto),
    experiences: experiences.map(mapWorkExperienceDto),
    projects: projects.map(mapProjectDto),
    education: education.map(mapEducationDto),
    certifications: certifications.map(mapCertificationDto),
  };

  publicPortfolioCache.set(cacheKey, payload);
  return payload;
}

/**
 * Return a single PUBLISHED project detail by slug (404 for missing or DRAFT records).
 */
export async function getPublicProjectBySlug(
  slug: string,
): Promise<PublicProjectDetailData> {
  const ownerId = await resolvePublicOwnerId();
  const project = await prisma.project.findFirst({
    where: {
      ownerId,
      slug,
      status: 'PUBLISHED',
    },
    include: PROJECT_WITH_MEDIA_INCLUDE,
  });

  if (!project) {
    throw AppError.notFound('PROJECT_NOT_FOUND', `Published project "${slug}" not found.`);
  }

  return {
    project: mapProjectDto(project),
  };
}

export const publicPortfolioRouter = Router();

publicPortfolioRouter.get('/portfolio', async (_req, res) => {
  const data = await getPublicPortfolio();
  sendSuccess<PublicPortfolioData>(res, data);
});

publicPortfolioRouter.get(
  '/projects/:slug',
  validateRequest({ params: ProjectSlugParamSchema }),
  async (req, res) => {
    const { slug } = req.validated!.params as ProjectSlugParam;
    const data = await getPublicProjectBySlug(slug);
    sendSuccess<PublicProjectDetailData>(res, data);
  },
);
