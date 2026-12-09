import type {
  CertificationDto,
  EducationDto,
  MediaSummary,
  PortfolioRevisionDto,
  ProfileDto,
  ProjectDto,
  ProjectMediaItemDto,
  SkillDto,
  WorkExperienceDto,
} from '@tara/contracts';
import type { Prisma } from '../../generated/prisma/client.js';

export const MEDIA_SUMMARY_SELECT = {
  id: true,
  publicUrl: true,
  mimeType: true,
  sizeBytes: true,
  purpose: true,
} satisfies Prisma.MediaAssetSelect;

export const PROFILE_WITH_AVATAR_INCLUDE = {
  avatar: {
    select: MEDIA_SUMMARY_SELECT,
  },
} satisfies Prisma.ProfileInclude;

export const PROJECT_WITH_MEDIA_INCLUDE = {
  thumbnail: {
    select: MEDIA_SUMMARY_SELECT,
  },
  videoThumbnail: {
    select: MEDIA_SUMMARY_SELECT,
  },
  gallery: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    include: {
      mediaAsset: {
        select: MEDIA_SUMMARY_SELECT,
      },
    },
  },
} satisfies Prisma.ProjectInclude;

export const CERTIFICATION_WITH_IMAGE_INCLUDE = {
  image: {
    select: MEDIA_SUMMARY_SELECT,
  },
} satisfies Prisma.CertificationInclude;

export const EDUCATION_WITH_LOGO_INCLUDE = {
  logo: {
    select: MEDIA_SUMMARY_SELECT,
  },
} satisfies Prisma.EducationInclude;

export type ProfileWithAvatar = Prisma.ProfileGetPayload<{
  include: typeof PROFILE_WITH_AVATAR_INCLUDE;
}>;

export type ProjectWithMedia = Prisma.ProjectGetPayload<{
  include: typeof PROJECT_WITH_MEDIA_INCLUDE;
}>;

export type CertificationWithImage = Prisma.CertificationGetPayload<{
  include: typeof CERTIFICATION_WITH_IMAGE_INCLUDE;
}>;

export type EducationWithLogo = Prisma.EducationGetPayload<{
  include: typeof EDUCATION_WITH_LOGO_INCLUDE;
}>;

type SkillRecord = Prisma.SkillGetPayload<Record<string, never>>;
type WorkExperienceRecord = Prisma.WorkExperienceGetPayload<Record<string, never>>;
type PortfolioRevisionRecord = Prisma.PortfolioRevisionGetPayload<Record<string, never>>;

function toSocialLinks(value: Prisma.JsonValue): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, val] of Object.entries(value)) {
    if (typeof val === 'string') {
      result[key] = val;
    }
  }
  return result;
}

export function mapMediaSummary(
  media: Prisma.MediaAssetGetPayload<{ select: typeof MEDIA_SUMMARY_SELECT }> | null,
): MediaSummary | null {
  if (!media) {
    return null;
  }
  return {
    id: media.id,
    publicUrl: media.publicUrl,
    mimeType: media.mimeType,
    sizeBytes: media.sizeBytes,
    purpose: media.purpose,
  };
}

export function mapProfileDto(profile: ProfileWithAvatar): ProfileDto {
  return {
    id: profile.id,
    ownerId: profile.ownerId,
    fullName: profile.fullName,
    nickname: profile.nickname,
    headline: profile.headline,
    bioShort: profile.bioShort,
    bioLong: profile.bioLong,
    location: profile.location,
    openToWork: profile.openToWork,
    contactEmail: profile.contactEmail,
    socialLinks: toSocialLinks(profile.socialLinks),
    defaultLocale: profile.defaultLocale,
    avatarId: profile.avatarId,
    avatar: mapMediaSummary(profile.avatar),
    createdAt: profile.createdAt.toISOString(),
    updatedAt: profile.updatedAt.toISOString(),
  };
}

export function mapSkillDto(skill: SkillRecord): SkillDto {
  return {
    id: skill.id,
    ownerId: skill.ownerId,
    name: skill.name,
    category: skill.category,
    proficiency: skill.proficiency,
    status: skill.status,
    sortOrder: skill.sortOrder,
    featured: skill.featured,
    createdAt: skill.createdAt.toISOString(),
    updatedAt: skill.updatedAt.toISOString(),
  };
}

export function mapWorkExperienceDto(exp: WorkExperienceRecord): WorkExperienceDto {
  return {
    id: exp.id,
    ownerId: exp.ownerId,
    company: exp.company,
    role: exp.role,
    location: exp.location,
    workMode: exp.workMode,
    startDate: exp.startDate.toISOString(),
    endDate: exp.endDate ? exp.endDate.toISOString() : null,
    isCurrent: exp.isCurrent,
    summary: exp.summary,
    achievements: exp.achievements,
    techStack: exp.techStack,
    status: exp.status,
    sortOrder: exp.sortOrder,
    createdAt: exp.createdAt.toISOString(),
    updatedAt: exp.updatedAt.toISOString(),
  };
}

export function mapProjectMediaItemDto(
  item: ProjectWithMedia['gallery'][number],
): ProjectMediaItemDto {
  return {
    id: item.id,
    projectId: item.projectId,
    mediaAssetId: item.mediaAssetId,
    caption: item.caption,
    sortOrder: item.sortOrder,
    createdAt: item.createdAt.toISOString(),
    mediaAsset: mapMediaSummary(item.mediaAsset)!,
  };
}

export function mapProjectDto(project: ProjectWithMedia): ProjectDto {
  return {
    id: project.id,
    ownerId: project.ownerId,
    title: project.title,
    slug: project.slug,
    summary: project.summary,
    description: project.description,
    role: project.role,
    context: project.context,
    organization: project.organization,
    teamSize: project.teamSize,
    // Rows created before the column existed hold NULL instead of an empty array.
    contributions: project.contributions ?? [],
    startDate: project.startDate?.toISOString() ?? null,
    endDate: project.endDate?.toISOString() ?? null,
    isCurrent: project.isCurrent,
    techStack: project.techStack,
    repoUrl: project.repoUrl,
    liveUrl: project.liveUrl,
    demoAccessNote: project.demoAccessNote,
    videoUrl: project.videoUrl,
    thumbnailId: project.thumbnailId,
    videoThumbnailId: project.videoThumbnailId,
    thumbnail: mapMediaSummary(project.thumbnail),
    videoThumbnail: mapMediaSummary(project.videoThumbnail),
    gallery: project.gallery.map(mapProjectMediaItemDto),
    featured: project.featured,
    status: project.status,
    sortOrder: project.sortOrder,
    createdAt: project.createdAt.toISOString(),
    updatedAt: project.updatedAt.toISOString(),
  };
}

export function mapEducationDto(education: EducationWithLogo): EducationDto {
  return {
    id: education.id,
    ownerId: education.ownerId,
    institution: education.institution,
    degree: education.degree,
    fieldOfStudy: education.fieldOfStudy,
    startDate: education.startDate.toISOString(),
    endDate: education.endDate ? education.endDate.toISOString() : null,
    isCurrent: education.isCurrent,
    highlights: education.highlights,
    logoId: education.logoId,
    logo: mapMediaSummary(education.logo),
    status: education.status,
    sortOrder: education.sortOrder,
    createdAt: education.createdAt.toISOString(),
    updatedAt: education.updatedAt.toISOString(),
  };
}

export function mapCertificationDto(cert: CertificationWithImage): CertificationDto {
  return {
    id: cert.id,
    ownerId: cert.ownerId,
    name: cert.name,
    issuer: cert.issuer,
    issueDate: cert.issueDate.toISOString(),
    expiryDate: cert.expiryDate ? cert.expiryDate.toISOString() : null,
    credentialId: cert.credentialId,
    credentialUrl: cert.credentialUrl,
    imageId: cert.imageId,
    image: mapMediaSummary(cert.image),
    status: cert.status,
    sortOrder: cert.sortOrder,
    createdAt: cert.createdAt.toISOString(),
    updatedAt: cert.updatedAt.toISOString(),
  };
}

export function mapPortfolioRevisionDto(
  revision: PortfolioRevisionRecord,
): PortfolioRevisionDto {
  return {
    id: revision.id,
    ownerId: revision.ownerId,
    entityType: revision.entityType,
    entityId: revision.entityId,
    action: revision.action,
    summary: revision.summary,
    beforeJson: revision.beforeJson ?? null,
    afterJson: revision.afterJson ?? null,
    createdAt: revision.createdAt.toISOString(),
  };
}
