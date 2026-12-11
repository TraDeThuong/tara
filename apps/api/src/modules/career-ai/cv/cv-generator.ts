import {
  CAREER_AI_SCHEMA_VERSION,
  CvContentSchema,
  type CompatibilityReport,
  type CvContent,
  type StructuredJd,
} from '@tara/contracts';
import { z } from 'zod';
import { AppError } from '../../../shared/errors/app-error.js';
import type {
  ProfileSnapshot,
  SnapshotExperience,
  SnapshotProject,
} from '../analysis/profile-snapshot.port.js';
import {
  buildTailoredCvPrompt,
  getLlmProvider,
  type LlmProvider,
  type LlmUsageTelemetry,
} from '../llm/index.js';
import { formatZodIssues } from '../llm/llm-utils.js';

// ---------------------------------------------------------------------------
// LLM draft contract (selection + prose only; facts come from the snapshot)
// ---------------------------------------------------------------------------

const LlmCvEntityDraftSchema = z.object({
  sourceId: z.string(),
  include: z.boolean(),
  tailoredBullets: z.array(z.string()),
});

const LlmCvInclusionSchema = z.object({
  sourceId: z.string(),
  include: z.boolean(),
});

export const LlmTailoredCvDraftSchema = z.object({
  schemaVersion: z.literal(CAREER_AI_SCHEMA_VERSION),
  summary: z.string(),
  skillIds: z.array(z.string()),
  experiences: z.array(LlmCvEntityDraftSchema),
  projects: z.array(LlmCvEntityDraftSchema),
  education: z.array(LlmCvInclusionSchema),
  certifications: z.array(LlmCvInclusionSchema),
});
export type LlmTailoredCvDraft = z.infer<typeof LlmTailoredCvDraftSchema>;

export const CV_MAX_BULLETS_PER_ENTITY = 5;
const CV_MAX_BULLET_CHARS = 320;
const CV_MAX_SUMMARY_CHARS = 1200;

// ---------------------------------------------------------------------------
// Deterministic formatting helpers
// ---------------------------------------------------------------------------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Format an ISO `YYYY-MM-DD` date as `Mon YYYY` without timezone drift. */
export function formatCvMonth(isoDate: string | null): string | null {
  if (!isoDate) return null;
  const match = /^(\d{4})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const monthIndex = Number(match[2]) - 1;
  const month = MONTHS[monthIndex];
  return month ? `${month} ${match[1]}` : match[1]!;
}

export function formatCvPeriod(
  startDate: string | null,
  endDate: string | null,
  isCurrent: boolean,
): string {
  const start = formatCvMonth(startDate);
  const end = isCurrent ? 'Present' : formatCvMonth(endDate);
  if (start && end) return `${start} – ${end}`;
  return start ?? end ?? '—';
}

function humanizeLinkLabel(key: string): string {
  const known: Record<string, string> = {
    github: 'GitHub',
    linkedin: 'LinkedIn',
    gitlab: 'GitLab',
    youtube: 'YouTube',
    x: 'X',
  };
  const lower = key.toLowerCase();
  if (known[lower]) return known[lower];
  return key.charAt(0).toUpperCase() + key.slice(1);
}

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

/** Extract normalized numeric tokens (e.g. `30`, `2.5`, `10000`) from free text. */
export function extractNumberTokens(text: string): Set<string> {
  const tokens = new Set<string>();
  for (const match of text.matchAll(/\d+(?:[.,]\d+)*/g)) {
    const normalized = match[0].replace(/,/g, '');
    tokens.add(normalized);
    // `1.5` and `1,5` style decimals both normalize to the same digits-only token too.
    tokens.add(normalized.replace(/\./g, ''));
  }
  return tokens;
}

/**
 * A bullet is grounded only if every number it contains literally appears in the
 * source entity's own text. This deterministically blocks fabricated metrics.
 */
export function hasOnlyGroundedNumbers(bullet: string, sourceNumbers: Set<string>): boolean {
  for (const match of bullet.matchAll(/\d+(?:[.,]\d+)*/g)) {
    const normalized = match[0].replace(/,/g, '');
    if (!sourceNumbers.has(normalized) && !sourceNumbers.has(normalized.replace(/\./g, ''))) {
      return false;
    }
  }
  return true;
}

function experienceSourceText(exp: SnapshotExperience): string {
  return [
    exp.company,
    exp.role,
    exp.location ?? '',
    exp.startDate ?? '',
    exp.endDate ?? '',
    exp.summary,
    ...exp.achievements,
    ...exp.techStack,
  ].join(' \n ');
}

function projectSourceText(project: SnapshotProject): string {
  return [
    project.title,
    project.role ?? '',
    project.organization ?? '',
    project.teamSize !== null ? String(project.teamSize) : '',
    project.startDate ?? '',
    project.endDate ?? '',
    project.summary,
    project.description,
    ...project.contributions,
    ...project.techStack,
  ].join(' \n ');
}

export interface SanitizeBulletsResult {
  bullets: string[];
  droppedUngrounded: number;
}

export function sanitizeTailoredBullets(
  rawBullets: string[],
  sourceText: string,
): SanitizeBulletsResult {
  const sourceNumbers = extractNumberTokens(sourceText);
  const seen = new Set<string>();
  const bullets: string[] = [];
  let droppedUngrounded = 0;

  for (const raw of rawBullets) {
    const cleaned = collapseWhitespace(raw.replace(/^\s*(?:[-•*▪●]|\d+[.)])\s+/, ''));
    if (!cleaned) continue;
    const bullet =
      cleaned.length > CV_MAX_BULLET_CHARS
        ? `${cleaned.slice(0, CV_MAX_BULLET_CHARS - 1).trimEnd()}…`
        : cleaned;
    const dedupeKey = bullet.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    if (!hasOnlyGroundedNumbers(bullet, sourceNumbers)) {
      droppedUngrounded += 1;
      continue;
    }
    seen.add(dedupeKey);
    bullets.push(bullet);
    if (bullets.length >= CV_MAX_BULLETS_PER_ENTITY) break;
  }

  return { bullets, droppedUngrounded };
}

function fallbackBullets(items: string[]): string[] {
  return items
    .map((item) => collapseWhitespace(item))
    .filter((item) => item.length > 0)
    .slice(0, CV_MAX_BULLETS_PER_ENTITY);
}

function indexDraftEntries<T extends { sourceId: string }>(
  entries: T[],
  validIds: Set<string>,
  warnings: string[],
  label: string,
): Map<string, T> {
  const indexed = new Map<string, T>();
  let unknown = 0;
  for (const entry of entries) {
    if (!validIds.has(entry.sourceId)) {
      unknown += 1;
      continue;
    }
    if (!indexed.has(entry.sourceId)) {
      indexed.set(entry.sourceId, entry);
    }
  }
  if (unknown > 0) {
    warnings.push(`Stripped ${unknown} unknown ${label} sourceId(s) returned by the model.`);
  }
  return indexed;
}

// ---------------------------------------------------------------------------
// Deterministic assembly
// ---------------------------------------------------------------------------

export interface AssembleCvResult {
  content: CvContent;
  warnings: string[];
}

/**
 * Build a `CvContent` document whose factual fields are copied verbatim from the
 * profile snapshot. The LLM draft only contributes the summary, relevance ordering,
 * inclusion flags and number-grounded bullets (`DEC-056`).
 */
export function assembleCvContent(
  snapshot: ProfileSnapshot,
  draft: LlmTailoredCvDraft,
): AssembleCvResult {
  const profile = snapshot.profile;
  if (!profile) {
    throw AppError.badRequest(
      'PROFILE_REQUIRED',
      'Create your Profile before generating a tailored CV.',
    );
  }

  const warnings: string[] = [];
  const grounded = new Set<string>([profile.id]);

  // Header (verbatim profile facts)
  const links = Object.entries(profile.socialLinks)
    .filter((entry): entry is [string, string] => {
      const value = entry[1];
      return typeof value === 'string' && /^https?:\/\//i.test(value);
    })
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, url]) => ({ label: humanizeLinkLabel(key), url }));

  // Summary (LLM prose, falling back to the profile's own short bio)
  let summary = collapseWhitespace(draft.summary);
  if (summary.length > CV_MAX_SUMMARY_CHARS) {
    summary = `${summary.slice(0, CV_MAX_SUMMARY_CHARS - 1).trimEnd()}…`;
  }
  if (!summary) {
    summary = collapseWhitespace(profile.bioShort) || profile.headline;
    warnings.push('Model returned an empty summary; used the profile short bio instead.');
  }

  // Skills: relevance order from the model, names/proficiency from the snapshot
  const skillById = new Map(snapshot.skills.map((skill) => [skill.id, skill]));
  const orderedSkillIds: string[] = [];
  const seenSkill = new Set<string>();
  let unknownSkills = 0;
  for (const id of draft.skillIds) {
    if (!skillById.has(id)) {
      unknownSkills += 1;
      continue;
    }
    if (seenSkill.has(id)) continue;
    seenSkill.add(id);
    orderedSkillIds.push(id);
  }
  if (unknownSkills > 0) {
    warnings.push(`Stripped ${unknownSkills} unknown skill sourceId(s) returned by the model.`);
  }
  if (orderedSkillIds.length === 0) {
    orderedSkillIds.push(...snapshot.skills.map((skill) => skill.id));
  }

  const skillGroups = new Map<string, CvContent['skills'][number]['items']>();
  for (const id of orderedSkillIds) {
    const skill = skillById.get(id)!;
    const items = skillGroups.get(skill.category) ?? [];
    items.push({ sourceId: skill.id, name: skill.name, proficiency: skill.proficiency });
    skillGroups.set(skill.category, items);
    grounded.add(skill.id);
  }
  const skills = [...skillGroups.entries()].map(([category, items]) => ({ category, items }));

  // Experiences
  const expDrafts = indexDraftEntries(
    draft.experiences,
    new Set(snapshot.experiences.map((exp) => exp.id)),
    warnings,
    'experience',
  );
  let droppedBullets = 0;
  const experiences = snapshot.experiences.map((exp) => {
    const entry = expDrafts.get(exp.id);
    const sanitized = sanitizeTailoredBullets(entry?.tailoredBullets ?? [], experienceSourceText(exp));
    droppedBullets += sanitized.droppedUngrounded;
    const tailoredBullets =
      sanitized.bullets.length > 0 ? sanitized.bullets : fallbackBullets(exp.achievements);
    grounded.add(exp.id);
    return {
      sourceId: exp.id,
      company: exp.company,
      role: exp.role,
      period: formatCvPeriod(exp.startDate, exp.endDate, exp.isCurrent),
      location: exp.location,
      tailoredBullets,
      included: entry?.include ?? true,
    };
  });

  // Projects
  const projectDrafts = indexDraftEntries(
    draft.projects,
    new Set(snapshot.projects.map((project) => project.id)),
    warnings,
    'project',
  );
  const projects = snapshot.projects.map((project) => {
    const entry = projectDrafts.get(project.id);
    const sanitized = sanitizeTailoredBullets(
      entry?.tailoredBullets ?? [],
      projectSourceText(project),
    );
    droppedBullets += sanitized.droppedUngrounded;
    const tailoredBullets =
      sanitized.bullets.length > 0 ? sanitized.bullets : fallbackBullets(project.contributions);
    grounded.add(project.id);
    return {
      sourceId: project.id,
      title: project.title,
      role: project.role,
      techStack: [...project.techStack],
      url: project.liveUrl ?? project.repoUrl,
      tailoredBullets,
      // Without a draft entry, keep only featured projects to avoid an overlong CV.
      included: entry?.include ?? project.featured,
    };
  });

  if (droppedBullets > 0) {
    warnings.push(
      `Dropped ${droppedBullets} bullet(s) containing numbers not present in the source portfolio entry.`,
    );
  }

  // Education
  const eduDrafts = indexDraftEntries(
    draft.education,
    new Set(snapshot.education.map((edu) => edu.id)),
    warnings,
    'education',
  );
  const education = snapshot.education.map((edu) => {
    grounded.add(edu.id);
    return {
      sourceId: edu.id,
      institution: edu.institution,
      degree: edu.degree,
      fieldOfStudy: edu.fieldOfStudy,
      period: formatCvPeriod(edu.startDate, edu.endDate, edu.isCurrent),
      highlights: fallbackBullets(edu.highlights),
      included: eduDrafts.get(edu.id)?.include ?? true,
    };
  });

  // Certifications
  const certDrafts = indexDraftEntries(
    draft.certifications,
    new Set(snapshot.certifications.map((cert) => cert.id)),
    warnings,
    'certification',
  );
  const certifications = snapshot.certifications.map((cert) => {
    grounded.add(cert.id);
    return {
      sourceId: cert.id,
      name: cert.name,
      issuer: cert.issuer,
      date: formatCvMonth(cert.issueDate) ?? '—',
      included: certDrafts.get(cert.id)?.include ?? true,
    };
  });

  const candidate: CvContent = {
    schemaVersion: CAREER_AI_SCHEMA_VERSION,
    header: {
      fullName: profile.fullName,
      headline: profile.headline,
      email: profile.contactEmail,
      location: profile.location,
      links,
    },
    summary,
    skills,
    experiences,
    projects,
    education,
    certifications,
    // The snapshot has no structured language records; the owner adds them in the editor.
    languages: [],
    groundedSourceIds: [...grounded],
  };

  const validation = CvContentSchema.safeParse(candidate);
  if (!validation.success) {
    throw AppError.unprocessable(
      'CV_CONTENT_INVALID',
      `Assembled CV failed schema validation: ${formatZodIssues(validation.error)}`,
    );
  }

  return { content: validation.data, warnings };
}

// ---------------------------------------------------------------------------
// Grounding helpers shared with PATCH validation
// ---------------------------------------------------------------------------

/** Collect every entity `sourceId` referenced by a CV document (excluding `groundedSourceIds`). */
export function collectCvContentSourceIds(content: CvContent): Set<string> {
  const ids = new Set<string>();
  for (const group of content.skills) {
    for (const item of group.items) ids.add(item.sourceId);
  }
  for (const item of content.experiences) ids.add(item.sourceId);
  for (const item of content.projects) ids.add(item.sourceId);
  for (const item of content.education) ids.add(item.sourceId);
  for (const item of content.certifications) ids.add(item.sourceId);
  return ids;
}

// ---------------------------------------------------------------------------
// Prompt inputs & LLM call
// ---------------------------------------------------------------------------

export function buildCvStructuredJdInput(structuredJd: StructuredJd): string {
  return JSON.stringify({
    roleTitle: structuredJd.roleTitle,
    seniorityLevel: structuredJd.seniorityLevel,
    domain: structuredJd.domain,
    summary: structuredJd.summary,
    responsibilities: structuredJd.responsibilities.map((resp) => resp.statement),
    requirements: structuredJd.requirements
      .filter(
        (req) => req.category !== 'APPLICATION_PROCESS' && req.category !== 'JOB_OVERVIEW',
      )
      .map((req) => ({
        reqId: req.reqId,
        importance: req.importance,
        statement: req.statement,
        keywords: req.keywords,
      })),
  });
}

export function buildCvAnalysisGuidance(report: CompatibilityReport | null): string | null {
  if (!report) return null;
  const sourceIdByEvidenceId = new Map(
    report.evidenceMap.map((item) => [item.evidenceId, item.sourceId]),
  );
  const toSourceIds = (evidenceIds: string[]) => [
    ...new Set(
      evidenceIds
        .map((id) => sourceIdByEvidenceId.get(id))
        .filter((id): id is string => typeof id === 'string'),
    ),
  ];

  return JSON.stringify({
    overallScore: report.overallScore.score,
    verdict: report.applicationRecommendations.shouldApply,
    positioningStrategy: report.applicationRecommendations.positioningStrategy,
    strengths: report.strengths.slice(0, 6),
    matched: report.matchedRequirements.map((req) => ({
      reqId: req.reqId,
      statement: req.statement,
      supportingSourceIds: toSourceIds(req.evidenceIds),
    })),
    partial: report.partialMatches.map((req) => ({
      reqId: req.reqId,
      statement: req.statement,
      missingAspect: req.missingAspect,
    })),
    missing: report.missingRequirements.slice(0, 12).map((req) => ({
      reqId: req.reqId,
      statement: req.statement,
      importance: req.importance,
    })),
  });
}

export interface GenerateCvDraftResult {
  draft: LlmTailoredCvDraft;
  usage: LlmUsageTelemetry;
}

export async function generateTailoredCvDraft(input: {
  profileContext: string;
  structuredJd: StructuredJd;
  report: CompatibilityReport | null;
  provider?: LlmProvider;
}): Promise<GenerateCvDraftResult> {
  const prompt = buildTailoredCvPrompt({
    profileContext: input.profileContext,
    structuredJdJson: buildCvStructuredJdInput(input.structuredJd),
    analysisGuidanceJson: buildCvAnalysisGuidance(input.report),
  });
  const provider = input.provider ?? getLlmProvider();

  const result = await provider.generateStructured({
    schemaName: 'LlmTailoredCvDraft',
    schema: LlmTailoredCvDraftSchema,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    promptVersion: prompt.promptVersion,
    modelTier: 'primary',
    temperature: 0.3,
    maxOutputTokens: 6144,
  });

  return { draft: result.data, usage: result.usage };
}
