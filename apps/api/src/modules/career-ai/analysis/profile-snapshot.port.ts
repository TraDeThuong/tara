import { createHash } from 'node:crypto';
import {
  CAREER_AI_SCHEMA_VERSION,
  type ContentStatus,
  type EvidenceSourceType,
  type ProjectContext,
  type SkillProficiency,
} from '@tara/contracts';
import { prisma } from '../../../shared/db/prisma.js';

export interface ProfileSnapshotOptions {
  publishedOnly?: boolean;
}

export interface SnapshotProfile {
  id: string;
  fullName: string;
  nickname: string | null;
  headline: string;
  bioShort: string;
  bioLong: string;
  location: string | null;
  openToWork: boolean;
  contactEmail: string | null;
  socialLinks: Record<string, unknown>;
  defaultLocale: string;
}

export interface SnapshotSkill {
  id: string;
  name: string;
  category: string;
  proficiency: SkillProficiency;
  featured: boolean;
  status: ContentStatus;
}

export interface SnapshotExperience {
  id: string;
  company: string;
  role: string;
  location: string | null;
  workMode: string | null;
  startDate: string | null;
  endDate: string | null;
  isCurrent: boolean;
  summary: string;
  achievements: string[];
  techStack: string[];
  status: ContentStatus;
}

export interface SnapshotProject {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  role: string | null;
  context: ProjectContext;
  organization: string | null;
  teamSize: number | null;
  contributions: string[];
  startDate: string | null;
  endDate: string | null;
  isCurrent: boolean;
  techStack: string[];
  repoUrl: string | null;
  liveUrl: string | null;
  featured: boolean;
  status: ContentStatus;
}

export interface SnapshotEducation {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string | null;
  startDate: string | null;
  endDate: string | null;
  isCurrent: boolean;
  highlights: string[];
  status: ContentStatus;
}

export interface SnapshotCertification {
  id: string;
  name: string;
  issuer: string;
  issueDate: string | null;
  expiryDate: string | null;
  credentialId: string | null;
  credentialUrl: string | null;
  status: ContentStatus;
}

export interface ProfileSnapshot {
  schemaVersion: typeof CAREER_AI_SCHEMA_VERSION;
  profile: SnapshotProfile | null;
  skills: SnapshotSkill[];
  experiences: SnapshotExperience[];
  projects: SnapshotProject[];
  education: SnapshotEducation[];
  certifications: SnapshotCertification[];
}

export interface OwnerProfileSnapshotResult {
  snapshot: ProfileSnapshot;
  snapshotJson: string;
  snapshotHash: string;
  validSourceIds: Map<string, EvidenceSourceType>;
}

/**
 * Read-only port boundary isolating `career-ai` from direct mutations or
 * schema coupling with the `portfolio` module.
 */
export interface ProfileSnapshotPort {
  getSnapshot(
    ownerId: string,
    options?: ProfileSnapshotOptions,
  ): Promise<OwnerProfileSnapshotResult>;
}

export function formatIsoDateOnly(date: Date | null): string | null {
  return date ? date.toISOString().slice(0, 10) : null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Recursively normalize plain object keys in alphabetical order while preserving
 * array element ordering so JSON serialization and SHA-256 hashing are deterministic.
 */
export function canonicalizeJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeJsonValue(item));
  }
  if (isPlainObject(value)) {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const entry = value[key];
      if (entry !== undefined) {
        sorted[key] = canonicalizeJsonValue(entry);
      }
    }
    return sorted;
  }
  return value;
}

export function canonicalJsonStringify(value: unknown): string {
  return JSON.stringify(canonicalizeJsonValue(value));
}

export function computeProfileSnapshotHash(snapshot: ProfileSnapshot): string {
  return createHash('sha256')
    .update(canonicalJsonStringify(snapshot), 'utf8')
    .digest('hex');
}

export function collectSnapshotSourceIds(
  snapshot: ProfileSnapshot,
): Map<string, EvidenceSourceType> {
  const validSourceIds = new Map<string, EvidenceSourceType>();

  if (snapshot.profile) {
    validSourceIds.set(snapshot.profile.id, 'PROFILE');
  }
  for (const skill of snapshot.skills) {
    validSourceIds.set(skill.id, 'SKILL');
  }
  for (const exp of snapshot.experiences) {
    validSourceIds.set(exp.id, 'EXPERIENCE');
  }
  for (const project of snapshot.projects) {
    validSourceIds.set(project.id, 'PROJECT');
  }
  for (const edu of snapshot.education) {
    validSourceIds.set(edu.id, 'EDUCATION');
  }
  for (const cert of snapshot.certifications) {
    validSourceIds.set(cert.id, 'CERTIFICATION');
  }

  return validSourceIds;
}

export function isValidSnapshotSourceId(
  validSourceIds: Map<string, EvidenceSourceType>,
  sourceId: string,
  expectedType?: EvidenceSourceType,
): boolean {
  const actualType = validSourceIds.get(sourceId);
  if (!actualType) return false;
  return expectedType ? actualType === expectedType : true;
}

function normalizeSocialLinks(raw: unknown): Record<string, unknown> {
  if (!isPlainObject(raw)) {
    return {};
  }
  return canonicalizeJsonValue(raw) as Record<string, unknown>;
}

/**
 * Fetch the owner's portfolio entities read-only with deterministic ordering
 * and canonical UUID anchors for evidence grounding.
 */
export async function getOwnerProfileSnapshot(
  ownerId: string,
  options?: ProfileSnapshotOptions,
): Promise<OwnerProfileSnapshotResult> {
  const statusFilter = options?.publishedOnly ? { status: 'PUBLISHED' as const } : {};

  const [profileRow, skillRows, experienceRows, projectRows, educationRows, certRows] =
    await Promise.all([
      prisma.profile.findUnique({
        where: { ownerId },
      }),
      prisma.skill.findMany({
        where: { ownerId, ...statusFilter },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }, { id: 'asc' }],
      }),
      prisma.workExperience.findMany({
        where: { ownerId, ...statusFilter },
        orderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }, { id: 'asc' }],
      }),
      prisma.project.findMany({
        where: { ownerId, ...statusFilter },
        orderBy: [{ sortOrder: 'asc' }, { featured: 'desc' }, { id: 'asc' }],
      }),
      prisma.education.findMany({
        where: { ownerId, ...statusFilter },
        orderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }, { id: 'asc' }],
      }),
      prisma.certification.findMany({
        where: { ownerId, ...statusFilter },
        orderBy: [{ sortOrder: 'asc' }, { issueDate: 'desc' }, { id: 'asc' }],
      }),
    ]);

  const snapshot: ProfileSnapshot = {
    schemaVersion: CAREER_AI_SCHEMA_VERSION,
    profile: profileRow
      ? {
          id: profileRow.id,
          fullName: profileRow.fullName,
          nickname: profileRow.nickname,
          headline: profileRow.headline,
          bioShort: profileRow.bioShort,
          bioLong: profileRow.bioLong,
          location: profileRow.location,
          openToWork: profileRow.openToWork,
          contactEmail: profileRow.contactEmail,
          socialLinks: normalizeSocialLinks(profileRow.socialLinks),
          defaultLocale: profileRow.defaultLocale,
        }
      : null,
    skills: skillRows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      proficiency: row.proficiency,
      featured: row.featured,
      status: row.status,
    })),
    experiences: experienceRows.map((row) => ({
      id: row.id,
      company: row.company,
      role: row.role,
      location: row.location,
      workMode: row.workMode,
      startDate: formatIsoDateOnly(row.startDate),
      endDate: formatIsoDateOnly(row.endDate),
      isCurrent: row.isCurrent,
      summary: row.summary,
      achievements: [...row.achievements],
      techStack: [...row.techStack],
      status: row.status,
    })),
    projects: projectRows.map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      summary: row.summary,
      description: row.description,
      role: row.role,
      context: row.context,
      organization: row.organization,
      teamSize: row.teamSize,
      contributions: [...row.contributions],
      startDate: formatIsoDateOnly(row.startDate),
      endDate: formatIsoDateOnly(row.endDate),
      isCurrent: row.isCurrent,
      techStack: [...row.techStack],
      repoUrl: row.repoUrl,
      liveUrl: row.liveUrl,
      featured: row.featured,
      status: row.status,
    })),
    education: educationRows.map((row) => ({
      id: row.id,
      institution: row.institution,
      degree: row.degree,
      fieldOfStudy: row.fieldOfStudy,
      startDate: formatIsoDateOnly(row.startDate),
      endDate: formatIsoDateOnly(row.endDate),
      isCurrent: row.isCurrent,
      highlights: [...row.highlights],
      status: row.status,
    })),
    certifications: certRows.map((row) => ({
      id: row.id,
      name: row.name,
      issuer: row.issuer,
      issueDate: formatIsoDateOnly(row.issueDate),
      expiryDate: formatIsoDateOnly(row.expiryDate),
      credentialId: row.credentialId,
      credentialUrl: row.credentialUrl,
      status: row.status,
    })),
  };

  const snapshotJson = canonicalJsonStringify(snapshot);
  const snapshotHash = computeProfileSnapshotHash(snapshot);
  const validSourceIds = collectSnapshotSourceIds(snapshot);

  return {
    snapshot,
    snapshotJson,
    snapshotHash,
    validSourceIds,
  };
}

export const prismaProfileSnapshotPort: ProfileSnapshotPort = {
  getSnapshot: getOwnerProfileSnapshot,
};
