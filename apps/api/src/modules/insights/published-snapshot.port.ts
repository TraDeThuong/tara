import { createHash } from 'node:crypto';
import {
  INSIGHTS_SCHEMA_VERSION,
  type InsightsEvidenceRef,
  type InsightsEvidenceSourceType,
  type PortfolioInsightsDeterministic,
  type ProjectContext,
  type SkillProficiency,
} from '@tara/contracts';
import { prisma } from '../../shared/db/prisma.js';
import {
  canonicalJsonStringify,
  formatIsoDateOnly,
} from '../career-ai/analysis/profile-snapshot.port.js';
import { stripMarkdownNoise } from '../career-ai/analysis/profile-prompt-formatter.js';
import {
  computeMergedExperienceMonths,
  isInternshipRole,
} from './deterministic-analyzer.js';

export interface PublishedInsightsProfile {
  id: string;
  fullName: string;
  nickname: string | null;
  headline: string;
  bioShort: string;
  bioLong: string;
  location: string | null;
  openToWork: boolean;
  contactEmail: string | null;
  hasAvatar: boolean;
  socialLinksCount: number;
  defaultLocale: string;
}

export interface PublishedInsightsSkill {
  id: string;
  name: string;
  category: string;
  proficiency: SkillProficiency;
  featured: boolean;
}

export interface PublishedInsightsExperience {
  id: string;
  company: string;
  role: string;
  location: string | null;
  workMode: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  summary: string;
  achievements: string[];
  techStack: string[];
}

export interface PublishedInsightsProject {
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
  videoUrl: string | null;
  hasThumbnail: boolean;
  galleryCount: number;
  featured: boolean;
}

export interface PublishedInsightsEducation {
  id: string;
  institution: string;
  degree: string;
  fieldOfStudy: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  highlights: string[];
  hasLogo: boolean;
}

export interface PublishedInsightsCertification {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  expiryDate: string | null;
  credentialId: string | null;
  credentialUrl: string | null;
  hasImage: boolean;
}

export interface PublishedInsightsJournalProfile {
  id: string;
  headline: string;
  subheadline: string | null;
  storyMarkdown: string;
  futureMarkdown: string;
  values: unknown[];
  horizons: unknown[];
}

export interface PublishedInsightsJournalPost {
  id: string;
  kind: 'ARTICLE' | 'PRINCIPLE';
  title: string;
  slug: string;
  excerpt: string;
  contentExcerpt: string;
  category: string;
  readingTimeMinutes: number;
  featured: boolean;
  publishedAt: string;
  contentWordCount: number;
  linkedEvidenceCount: number;
  linkedEvidenceLabels: string[];
}

export interface PublishedPortfolioSnapshot {
  schemaVersion: typeof INSIGHTS_SCHEMA_VERSION;
  profile: PublishedInsightsProfile | null;
  skills: PublishedInsightsSkill[];
  experiences: PublishedInsightsExperience[];
  projects: PublishedInsightsProject[];
  education: PublishedInsightsEducation[];
  certifications: PublishedInsightsCertification[];
  journalProfile: PublishedInsightsJournalProfile | null;
  journalPosts: PublishedInsightsJournalPost[];
}

export interface PublishedInsightsSnapshotResult {
  snapshot: PublishedPortfolioSnapshot;
  snapshotJson: string;
  publishedSnapshotHash: string;
  validSourceIds: Map<string, InsightsEvidenceSourceType>;
  evidenceLookup: InsightsEvidenceRef[];
  isEmpty: boolean;
}

export interface PublishedSnapshotPort {
  getPublishedSnapshot(ownerId: string): Promise<PublishedInsightsSnapshotResult>;
}

function countNonEmptySocialLinks(raw: unknown): number {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return 0;
  }
  return Object.values(raw).filter(
    (val) => typeof val === 'string' && val.trim().length > 0,
  ).length;
}

function coerceJsonArray(raw: unknown): unknown[] {
  return Array.isArray(raw) ? raw : [];
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function buildPublishedEvidenceMetadata(snapshot: PublishedPortfolioSnapshot): {
  validSourceIds: Map<string, InsightsEvidenceSourceType>;
  evidenceLookup: InsightsEvidenceRef[];
} {
  const validSourceIds = new Map<string, InsightsEvidenceSourceType>();
  const evidenceLookup: InsightsEvidenceRef[] = [];

  if (snapshot.profile) {
    validSourceIds.set(snapshot.profile.id, 'PROFILE');
    evidenceLookup.push({
      sourceType: 'PROFILE',
      sourceId: snapshot.profile.id,
      label: snapshot.profile.fullName,
      sublabel: snapshot.profile.headline,
    });
  }

  for (const skill of snapshot.skills) {
    validSourceIds.set(skill.id, 'SKILL');
    evidenceLookup.push({
      sourceType: 'SKILL',
      sourceId: skill.id,
      label: skill.name,
      sublabel: `${skill.category} · ${skill.proficiency}`,
    });
  }

  for (const exp of snapshot.experiences) {
    validSourceIds.set(exp.id, 'EXPERIENCE');
    evidenceLookup.push({
      sourceType: 'EXPERIENCE',
      sourceId: exp.id,
      label: `${exp.role} @ ${exp.company}`,
      sublabel: `${exp.startDate}..${exp.isCurrent ? 'Present' : (exp.endDate ?? '?')}`,
    });
  }

  for (const proj of snapshot.projects) {
    validSourceIds.set(proj.id, 'PROJECT');
    evidenceLookup.push({
      sourceType: 'PROJECT',
      sourceId: proj.id,
      label: proj.title,
      sublabel: proj.role ? `${proj.context} · ${proj.role}` : proj.context,
    });
  }

  for (const edu of snapshot.education) {
    validSourceIds.set(edu.id, 'EDUCATION');
    evidenceLookup.push({
      sourceType: 'EDUCATION',
      sourceId: edu.id,
      label: `${edu.degree} — ${edu.institution}`,
      sublabel: edu.fieldOfStudy,
    });
  }

  for (const cert of snapshot.certifications) {
    validSourceIds.set(cert.id, 'CERTIFICATION');
    evidenceLookup.push({
      sourceType: 'CERTIFICATION',
      sourceId: cert.id,
      label: cert.name,
      sublabel: cert.issuer,
    });
  }

  if (snapshot.journalProfile) {
    validSourceIds.set(snapshot.journalProfile.id, 'JOURNAL_PROFILE');
    evidenceLookup.push({
      sourceType: 'JOURNAL_PROFILE',
      sourceId: snapshot.journalProfile.id,
      label: snapshot.journalProfile.headline,
      sublabel: 'Published Journal Story & Horizon',
    });
  }

  for (const post of snapshot.journalPosts) {
    validSourceIds.set(post.id, 'JOURNAL_POST');
    evidenceLookup.push({
      sourceType: 'JOURNAL_POST',
      sourceId: post.id,
      label: post.title,
      sublabel: `${post.category} · ${post.readingTimeMinutes}m read`,
    });
  }

  return { validSourceIds, evidenceLookup };
}

export function isPublishedSnapshotEmpty(snapshot: PublishedPortfolioSnapshot): boolean {
  return (
    snapshot.profile === null &&
    snapshot.skills.length === 0 &&
    snapshot.experiences.length === 0 &&
    snapshot.projects.length === 0 &&
    snapshot.education.length === 0 &&
    snapshot.certifications.length === 0 &&
    snapshot.journalProfile === null &&
    snapshot.journalPosts.length === 0
  );
}

/**
 * Fetch ONLY PUBLISHED portfolio + journal records for the authenticated owner
 * and produce a deterministic canonical SHA-256 snapshot hash.
 */
export async function getOwnerPublishedSnapshot(
  ownerId: string,
): Promise<PublishedInsightsSnapshotResult> {
  const [
    profileRow,
    skillRows,
    experienceRows,
    projectRows,
    educationRows,
    certRows,
    journalProfileRow,
    journalPostRows,
  ] = await Promise.all([
    prisma.profile.findUnique({ where: { ownerId } }),
    prisma.skill.findMany({
      where: { ownerId, status: 'PUBLISHED' },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    }),
    prisma.workExperience.findMany({
      where: { ownerId, status: 'PUBLISHED' },
      orderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }, { id: 'asc' }],
    }),
    prisma.project.findMany({
      where: { ownerId, status: 'PUBLISHED' },
      orderBy: [{ sortOrder: 'asc' }, { featured: 'desc' }, { id: 'asc' }],
      include: {
        _count: {
          select: { gallery: true },
        },
      },
    }),
    prisma.education.findMany({
      where: { ownerId, status: 'PUBLISHED' },
      orderBy: [{ sortOrder: 'asc' }, { startDate: 'desc' }, { id: 'asc' }],
    }),
    prisma.certification.findMany({
      where: { ownerId, status: 'PUBLISHED' },
      orderBy: [{ sortOrder: 'asc' }, { issueDate: 'desc' }, { id: 'asc' }],
    }),
    prisma.journalProfile.findUnique({
      where: { ownerId },
    }),
    prisma.journalPost.findMany({
      where: { ownerId, status: 'PUBLISHED' },
      orderBy: [{ featured: 'desc' }, { publishedAt: 'desc' }, { id: 'asc' }],
      include: {
        projectEvidences: {
          where: { project: { status: 'PUBLISHED' } },
          orderBy: [{ sortOrder: 'asc' }],
          select: { project: { select: { title: true } } },
        },
        experienceEvidences: {
          where: { workExperience: { status: 'PUBLISHED' } },
          orderBy: [{ sortOrder: 'asc' }],
          select: { workExperience: { select: { role: true, company: true } } },
        },
      },
    }),
  ]);

  const snapshot: PublishedPortfolioSnapshot = {
    schemaVersion: INSIGHTS_SCHEMA_VERSION,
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
          hasAvatar: Boolean(profileRow.avatarId),
          socialLinksCount: countNonEmptySocialLinks(profileRow.socialLinks),
          defaultLocale: profileRow.defaultLocale,
        }
      : null,
    skills: skillRows.map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      proficiency: row.proficiency,
      featured: row.featured,
    })),
    experiences: experienceRows.map((row) => ({
      id: row.id,
      company: row.company,
      role: row.role,
      location: row.location,
      workMode: row.workMode,
      startDate: formatIsoDateOnly(row.startDate) ?? '',
      endDate: formatIsoDateOnly(row.endDate),
      isCurrent: row.isCurrent,
      summary: row.summary,
      achievements: [...row.achievements],
      techStack: [...row.techStack],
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
      videoUrl: row.videoUrl,
      hasThumbnail: Boolean(row.thumbnailId),
      galleryCount: row._count.gallery,
      featured: row.featured,
    })),
    education: educationRows.map((row) => ({
      id: row.id,
      institution: row.institution,
      degree: row.degree,
      fieldOfStudy: row.fieldOfStudy,
      startDate: formatIsoDateOnly(row.startDate) ?? '',
      endDate: formatIsoDateOnly(row.endDate),
      isCurrent: row.isCurrent,
      highlights: [...row.highlights],
      hasLogo: Boolean(row.logoId),
    })),
    certifications: certRows.map((row) => ({
      id: row.id,
      name: row.name,
      issuer: row.issuer,
      issueDate: formatIsoDateOnly(row.issueDate) ?? '',
      expiryDate: formatIsoDateOnly(row.expiryDate),
      credentialId: row.credentialId,
      credentialUrl: row.credentialUrl,
      hasImage: Boolean(row.imageId),
    })),
    journalProfile:
      journalProfileRow && journalProfileRow.isPublished
        ? {
            id: journalProfileRow.id,
            headline: journalProfileRow.headline,
            subheadline: journalProfileRow.subheadline,
            storyMarkdown: journalProfileRow.storyMarkdown,
            futureMarkdown: journalProfileRow.futureMarkdown,
            values: coerceJsonArray(journalProfileRow.valuesJson),
            horizons: coerceJsonArray(journalProfileRow.horizonsJson),
          }
        : null,
    journalPosts: journalPostRows.map((row) => {
      const projectLabels = row.projectEvidences.map((ev) => `Project: ${ev.project.title}`);
      const experienceLabels = row.experienceEvidences.map(
        (ev) => `Exp: ${ev.workExperience.role} @ ${ev.workExperience.company}`,
      );
      const linkedEvidenceLabels = [...projectLabels, ...experienceLabels];
      return {
        id: row.id,
        kind: row.kind,
        title: row.title,
        slug: row.slug,
        excerpt: row.excerpt,
        contentExcerpt: stripMarkdownNoise(row.content, 550),
        category: row.category,
        readingTimeMinutes: row.readingTimeMinutes,
        featured: row.featured,
        publishedAt: (row.publishedAt ?? row.createdAt).toISOString().slice(0, 10),
        contentWordCount: countWords(row.content),
        linkedEvidenceCount: linkedEvidenceLabels.length,
        linkedEvidenceLabels,
      };
    }),
  };

  const snapshotJson = canonicalJsonStringify(snapshot);
  const publishedSnapshotHash = createHash('sha256')
    .update(snapshotJson, 'utf8')
    .digest('hex');
  const { validSourceIds, evidenceLookup } = buildPublishedEvidenceMetadata(snapshot);

  return {
    snapshot,
    snapshotJson,
    publishedSnapshotHash,
    validSourceIds,
    evidenceLookup,
    isEmpty: isPublishedSnapshotEmpty(snapshot),
  };
}

export const prismaPublishedSnapshotPort: PublishedSnapshotPort = {
  getPublishedSnapshot: getOwnerPublishedSnapshot,
};

function formatPeriod(
  startDate: string | null,
  endDate: string | null,
  isCurrent: boolean,
): string {
  const start = startDate ?? '?';
  const end = isCurrent ? 'Present' : (endDate ?? '?');
  return `${start}..${end}`;
}

/**
 * Format published Portfolio + Journal + deterministic metrics into a dense,
 * UUID-anchored prompt string so the LLM audit references real entities only.
 */
export function formatPublishedInsightsPrompt(
  snapshot: PublishedPortfolioSnapshot,
  deterministic: PortfolioInsightsDeterministic,
): string {
  const sections: string[] = [];

  const activeCertsCount =
    deterministic.credentialsHealth.validCerts +
    deterministic.credentialsHealth.expiringSoonCerts;
  const articleCount =
    deterministic.journalMetrics.articleCount ??
    snapshot.journalPosts.filter((p) => p.kind === 'ARTICLE').length;
  const principlePostCount =
    deterministic.journalMetrics.principlePostCount ??
    snapshot.journalPosts.filter((p) => p.kind === 'PRINCIPLE').length;
  const evidenceBackedPostsCount =
    deterministic.journalMetrics.evidenceBackedPostsCount ??
    snapshot.journalPosts.filter((p) => p.linkedEvidenceCount > 0).length;
  const internRoles =
    deterministic.experienceDepth.internRoles ??
    snapshot.experiences.filter((exp) => isInternshipRole(exp.role)).length;
  const nonInternRoles = Math.max(0, deterministic.experienceDepth.totalRoles - internRoles);
  const internMonths = deterministic.experienceDepth.internExperienceMonths ?? 0;
  const nonInternMonths =
    deterministic.experienceDepth.nonInternExperienceMonths ??
    deterministic.experienceDepth.totalExperienceMonths;

  sections.push(
    [
      'DETERMINISTIC TELEMETRY (FACTS ONLY — DO NOT COPY AS A SCORE):',
      `- Skills: ${deterministic.skillMatrix.evidenceCoveragePercent}% evidence coverage (${deterministic.skillMatrix.provenSkills.length} proven / ${snapshot.skills.length} published skills, ${deterministic.inventory.coreStack} core stack, ${deterministic.skillMatrix.unlistedTech.length} unlisted project/exp tech)`,
      `- Experience: ${deterministic.experienceDepth.totalRoles} roles (${nonInternRoles} non-intern, ${internRoles} internship/trainee), ${deterministic.experienceDepth.totalExperienceMonths} merged total months (${nonInternMonths} non-intern months, ${internMonths} internship months), ${deterministic.experienceDepth.quantifiedAchievementsCount}/${deterministic.experienceDepth.totalAchievements} quantified achievements (${deterministic.experienceDepth.quantifiedRatioPercent}%)`,
      `- Projects: ${deterministic.projectDepth.totalProjects} total (${deterministic.projectDepth.byContext.WORK} work, ${deterministic.projectDepth.byContext.FREELANCE} freelance, ${deterministic.projectDepth.byContext.PERSONAL} personal, ${deterministic.projectDepth.byContext.ACADEMIC} academic; ${deterministic.projectDepth.teamCount} team, ${deterministic.projectDepth.soloCount} solo, ${deterministic.projectDepth.withLiveUrl} live, ${deterministic.projectDepth.withRepoUrl} repo, ${deterministic.projectDepth.withVideo} video, ${deterministic.projectDepth.detailedCaseStudyCount} detailed case studies >=500 chars)`,
      `- Credentials: ${deterministic.credentialsHealth.educationCount} education (${deterministic.credentialsHealth.activeEducationCount} currently enrolled), ${activeCertsCount} active certs (${deterministic.credentialsHealth.expiringSoonCerts} expiring soon), ${deterministic.credentialsHealth.expiredCerts} expired certs`,
      `- Journal: profilePublished=${deterministic.journalMetrics.hasPublishedProfile}, ${articleCount} technical articles, ${principlePostCount} principle write-ups, ${evidenceBackedPostsCount} evidence-backed posts (${deterministic.journalMetrics.totalReadingMinutes} min total reading)`,
    ].join('\n'),
  );

  if (snapshot.profile) {
    const p = snapshot.profile;
    sections.push(
      [
        `PROFILE [id:${p.id}]: ${p.fullName} | ${p.headline} | ${p.location ?? 'Location N/A'} | openToWork=${p.openToWork}`,
        `Bio Short: ${stripMarkdownNoise(p.bioShort, 300)}`,
        `Bio Long: ${stripMarkdownNoise(p.bioLong, 700)}`,
      ].join('\n'),
    );
  } else {
    sections.push('PROFILE: MISSING (Owner has not created a Profile yet).');
  }

  if (snapshot.skills.length > 0) {
    const provenSet = new Set(deterministic.skillMatrix.provenSkills.map((s) => s.id));
    const grouped = new Map<string, string[]>();
    for (const skill of snapshot.skills) {
      const star = skill.featured ? '*' : '';
      const proofTag = provenSet.has(skill.id) ? 'proven' : 'unproven';
      const entry = `${skill.name}${star} (${skill.proficiency}|${proofTag}|id:${skill.id})`;
      const list = grouped.get(skill.category);
      if (list) {
        list.push(entry);
      } else {
        grouped.set(skill.category, [entry]);
      }
    }

    const lines = ['PUBLISHED SKILLS (*=Core Stack):'];
    for (const [category, entries] of grouped.entries()) {
      lines.push(`- ${category}: ${entries.join(', ')}`);
    }
    if (deterministic.skillMatrix.unlistedTech.length > 0) {
      lines.push(
        `- Unlisted Tech in Projects/Experiences (missing from Skills): ${deterministic.skillMatrix.unlistedTech
          .slice(0, 12)
          .map((t) => `${t.name} (${t.count}x)`)
          .join(', ')}`,
      );
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.experiences.length > 0) {
    const computedAt = new Date(deterministic.computedAt);
    const safeNow = Number.isNaN(computedAt.getTime()) ? new Date() : computedAt;
    const lines = ['PUBLISHED EXPERIENCES:'];
    for (const exp of snapshot.experiences) {
      const roleKind = isInternshipRole(exp.role) ? 'INTERNSHIP' : 'COMMERCIAL';
      const roleMonths = computeMergedExperienceMonths([exp], safeNow);
      const meta = [
        formatPeriod(exp.startDate, exp.endDate, exp.isCurrent),
        roleMonths > 0 ? `~${roleMonths} mo` : null,
        exp.location,
        exp.workMode,
      ]
        .filter(Boolean)
        .join(', ');
      lines.push(`- [id:${exp.id}] [${roleKind}] ${exp.role} @ ${exp.company} (${meta})`);
      if (exp.techStack.length > 0) {
        lines.push(`  Tech: ${exp.techStack.join(', ')}`);
      }
      lines.push(`  Summary: ${stripMarkdownNoise(exp.summary, 420)}`);
      if (exp.achievements.length > 0) {
        lines.push(`  Achievements: ${exp.achievements.join(' | ')}`);
      }
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.projects.length > 0) {
    const lines = ['PUBLISHED PROJECTS:'];
    for (const proj of snapshot.projects) {
      const metaParts = [
        proj.context,
        proj.role ? `role: ${proj.role}` : null,
        proj.teamSize ? `team: ${proj.teamSize}` : 'solo',
        proj.startDate || proj.endDate || proj.isCurrent
          ? formatPeriod(proj.startDate, proj.endDate, proj.isCurrent)
          : 'no-timeline',
        proj.liveUrl ? 'hasLive' : null,
        proj.repoUrl ? 'hasRepo' : null,
        proj.videoUrl ? 'hasVideo' : null,
      ].filter(Boolean);
      lines.push(`- [id:${proj.id}] ${proj.title} (${metaParts.join(', ')})`);
      if (proj.techStack.length > 0) {
        lines.push(`  Tech: ${proj.techStack.join(', ')}`);
      }
      lines.push(`  Summary: ${stripMarkdownNoise(proj.summary, 280)}`);
      if (proj.contributions.length > 0) {
        lines.push(`  Contributions: ${proj.contributions.join(' | ')}`);
      }
      const desc = stripMarkdownNoise(proj.description, 1000);
      if (desc) {
        lines.push(`  Case Study: ${desc}`);
      }
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.education.length > 0 || snapshot.certifications.length > 0) {
    const lines = ['PUBLISHED CREDENTIALS:'];
    for (const edu of snapshot.education) {
      const degreeLabel = edu.fieldOfStudy
        ? `${edu.degree} in ${edu.fieldOfStudy}`
        : edu.degree;
      lines.push(
        `- [id:${edu.id}] EDU: ${degreeLabel} — ${edu.institution} (${formatPeriod(edu.startDate, edu.endDate, edu.isCurrent)})`,
      );
      if (edu.highlights.length > 0) {
        lines.push(`  Highlights: ${edu.highlights.join(' | ')}`);
      }
    }
    for (const cert of snapshot.certifications) {
      const flags = [
        `issued ${cert.issueDate}`,
        cert.expiryDate ? `exp ${cert.expiryDate}` : 'no-expiry',
        cert.credentialUrl ? 'verified-url' : 'no-url',
      ].join(', ');
      lines.push(`- [id:${cert.id}] CERT: ${cert.name} — ${cert.issuer} (${flags})`);
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.journalProfile || snapshot.journalPosts.length > 0) {
    const lines = ['PUBLISHED JOURNAL & THOUGHT LEADERSHIP:'];
    if (snapshot.journalProfile) {
      const jp = snapshot.journalProfile;
      lines.push(
        `- [id:${jp.id}] Journal Showcase: "${jp.headline}"${jp.subheadline ? ` — ${jp.subheadline}` : ''}`,
      );
      lines.push(`  Story: ${stripMarkdownNoise(jp.storyMarkdown, 400)}`);
      lines.push(`  Future Horizon: ${stripMarkdownNoise(jp.futureMarkdown, 400)}`);
      if (jp.values.length > 0) {
        lines.push(`  Values (${jp.values.length}): ${JSON.stringify(jp.values).slice(0, 350)}`);
      }
      if (jp.horizons.length > 0) {
        lines.push(`  Horizons (${jp.horizons.length}): ${JSON.stringify(jp.horizons).slice(0, 350)}`);
      }
    } else {
      lines.push('- Journal Showcase Profile: Not published.');
    }

    const DETAIL_POST_LIMIT = 8;
    snapshot.journalPosts.forEach((post, index) => {
      if (index < DETAIL_POST_LIMIT) {
        lines.push(
          `- [id:${post.id}] ${post.kind} (${post.publishedAt}, ${post.category}, ${post.contentWordCount}w, ${post.readingTimeMinutes}m${post.featured ? ', featured' : ''}): "${post.title}"`,
        );
        const cleanExcerpt = stripMarkdownNoise(post.excerpt, 200);
        if (cleanExcerpt) {
          lines.push(`  Excerpt: ${cleanExcerpt}`);
        }
        if (post.contentExcerpt) {
          lines.push(`  Body Excerpt: ${post.contentExcerpt}`);
        }
        if (post.linkedEvidenceLabels.length > 0) {
          lines.push(
            `  Linked Portfolio Proof: ${post.linkedEvidenceLabels.slice(0, 6).join('; ')}`,
          );
        }
      } else {
        lines.push(
          `- [id:${post.id}] ${post.kind} (${post.publishedAt}, ${post.category}, ${post.contentWordCount}w): "${post.title}"`,
        );
      }
    });
    sections.push(lines.join('\n'));
  } else {
    sections.push('PUBLISHED JOURNAL: None yet.');
  }

  if (deterministic.careerAiCrossSignals.analyzedJdCount > 0) {
    const cross = deterministic.careerAiCrossSignals;
    const gapText =
      cross.topRecurringGaps.length > 0
        ? cross.topRecurringGaps.map((g) => `${g.label} (${g.count}x)`).join('; ')
        : 'none';
    sections.push(
      `HISTORICAL CAREER AI MARKET SIGNALS (advisory context for suggested actions only — do NOT penalize a pillar if the current published portfolio already addresses a past gap; ${cross.analyzedJdCount} recent JDs, avg score ${cross.averageJdScore ?? 'N/A'}): Top recurring gaps = ${gapText}`,
    );
  }

  return sections.join('\n\n');
}
