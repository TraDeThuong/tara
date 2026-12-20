import {
  CAREER_AI_SCHEMA_VERSION,
  CvContentSchema,
  type CompatibilityReport,
  type CvBulletSource,
  type CvContent,
  type StructuredJd,
} from '@tara/contracts';
import { z } from 'zod';
import { AppError } from '../../../shared/errors/app-error.js';
import {
  expandTechTerms,
  extractKnownTech,
  isGenericTechConcept,
  techTermsOf,
  textMentionsTerm,
} from '../../../shared/tech/tech-terms.js';
import {
  buildCvFacts,
  formatCvProfileContext,
  hasCliche,
  hasUnsupportedClaim,
  MEASURED_RESULT,
  isSoloProject,
  splitSentences,
  type CvFact,
} from './cv-facts.js';
import {
  formatExperienceTotalLine,
  stripMarkdownNoise,
} from '../analysis/profile-prompt-formatter.js';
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

const LlmCvBulletSchema = z.object({
  /** IDs from this entity's CITABLE FACTS (`cv-facts.ts`) that prove the bullet, such as "F3". */
  factIds: z.array(z.string()),
  text: z.string(),
});
type LlmCvBullet = z.infer<typeof LlmCvBulletSchema>;

const LlmCvEntityDraftSchema = z.object({
  sourceId: z.string(),
  include: z.boolean(),
  tailoredBullets: z.array(LlmCvBulletSchema),
});

const LlmCvInclusionSchema = z.object({
  sourceId: z.string(),
  include: z.boolean(),
});

export const LlmTailoredCvDraftSchema = z.object({
  schemaVersion: z.literal(CAREER_AI_SCHEMA_VERSION),
  headline: z.string().nullable(),
  summary: z.string(),
  /** The strongest proof for this job; checked like a bullet, then added to the summary. */
  summaryProof: LlmCvBulletSchema.extend({ sourceId: z.string() }).nullable(),
  tailoringNotes: z.array(z.string()),
  targetedKeywords: z.array(z.string()),
  skillIds: z.array(z.string()),
  experiences: z.array(LlmCvEntityDraftSchema),
  projects: z.array(LlmCvEntityDraftSchema),
  education: z.array(LlmCvInclusionSchema),
  certifications: z.array(LlmCvInclusionSchema),
});
export type LlmTailoredCvDraft = z.infer<typeof LlmTailoredCvDraftSchema>;

export const CV_MAX_BULLETS_PER_ENTITY = 5;
const CV_MAX_EXPERIENCE_BULLETS = 4;
const CV_MAX_PROJECT_BULLETS = 3;
/** More projects stay in the document, switched off, so the owner can swap them in. */
export const CV_MAX_INCLUDED_PROJECTS = 3;
const CV_MAX_TECH_STACK = 8;
const CV_MAX_BULLET_CHARS = 320;
const CV_MAX_SUMMARY_CHARS = 1200;
const CV_MAX_HEADLINE_CHARS = 100;
const RESTRICTED_SENIORITY_WORDS = [
  'senior',
  'staff',
  'principal',
  'lead',
  'architect',
  'director',
  'manager',
  'head',
] as const;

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

const NUMBER_TOKEN_REGEX = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g;

/** Extract normalized numeric tokens (e.g. `30`, `1.5`, `10000`) from free text. */
export function extractNumberTokens(text: string): Set<string> {
  const tokens = new Set<string>();
  for (const match of text.matchAll(NUMBER_TOKEN_REGEX)) {
    const normalized = match[0].replace(/,/g, '');
    tokens.add(normalized);
    // Allow `"OAuth 2.0"` to match `"OAuth2"` / `"OAuth 2"`, without collapsing `"1.5"` into `"15"`.
    if (normalized.endsWith('.0')) {
      tokens.add(normalized.slice(0, -2));
    }
  }
  return tokens;
}

/**
 * A bullet is grounded only if every number it contains literally appears in the
 * source entity's own text. This deterministically blocks fabricated metrics.
 */
export function hasOnlyGroundedNumbers(bullet: string, sourceNumbers: Set<string>): boolean {
  for (const match of bullet.matchAll(NUMBER_TOKEN_REGEX)) {
    const normalized = match[0].replace(/,/g, '');
    if (sourceNumbers.has(normalized)) continue;
    if (normalized.endsWith('.0') && sourceNumbers.has(normalized.slice(0, -2))) continue;
    return false;
  }
  return true;
}

function experienceSourceText(exp: SnapshotExperience): string {
  return [
    exp.company,
    exp.role,
    exp.location ?? '',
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
    project.summary,
    project.description,
    ...project.contributions,
    ...project.techStack,
  ].join(' \n ');
}

function profileGroundedSourceText(snapshot: ProfileSnapshot, now: Date): string {
  const profile = snapshot.profile;
  return [
    profile?.headline ?? '',
    profile?.bioShort ?? '',
    profile?.bioLong ?? '',
    formatExperienceTotalLine(snapshot, now),
    ...snapshot.experiences.map(experienceSourceText),
    ...snapshot.projects.map(projectSourceText),
    ...snapshot.education.flatMap((edu) => [
      edu.institution,
      edu.degree,
      edu.fieldOfStudy ?? '',
      ...edu.highlights,
    ]),
    ...snapshot.certifications.flatMap((cert) => [cert.name, cert.issuer]),
  ].join(' \n ');
}

function containsUnverifiedSeniority(headline: string, groundedSourceText: string): string | null {
  for (const word of RESTRICTED_SENIORITY_WORDS) {
    const pattern = new RegExp(`\\b${word}\\b`, 'i');
    if (pattern.test(headline) && !pattern.test(groundedSourceText)) {
      return word;
    }
  }
  return null;
}

function sanitizeShortList(items: string[], maxItems: number, maxChars: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    const cleaned = collapseWhitespace(raw.replace(/^\s*(?:[-•*▪●]|\d+[.)])\s+/, ''));
    if (!cleaned) continue;
    const item =
      cleaned.length > maxChars ? `${cleaned.slice(0, maxChars - 1).trimEnd()}…` : cleaned;
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
    if (result.length >= maxItems) break;
  }
  return result;
}

function normalizeHttpUrlOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

/**
 * Concrete technologies named in `text` that `sourceText` never mentions. Known products are
 * always checked; `extraTerms` adds the JD's and the owner's own technology names.
 */
export function findUngroundedTech(
  text: string,
  sourceText: string,
  extraTerms: Iterable<string> = [],
): string[] {
  const mentioned = new Set(extractKnownTech(text));
  for (const term of extraTerms) {
    if (textMentionsTerm(text, term)) mentioned.add(term);
  }
  const grounded = expandTechTerms(extractKnownTech(sourceText));
  return [...mentioned].filter(
    (term) =>
      !isGenericTechConcept(term) && !grounded.has(term) && !textMentionsTerm(sourceText, term),
  );
}

const NEAR_DUPLICATE_SIMILARITY = 0.75;

function contentWords(text: string): Set<string> {
  return new Set((text.toLowerCase().match(/[\p{L}\p{N}+#]{3,}/gu) ?? []));
}

function isNearDuplicate(words: Set<string>, existing: Set<string>[]): boolean {
  return existing.some((other) => {
    const shared = [...words].filter((word) => other.has(word)).length;
    const union = words.size + other.size - shared;
    return union > 0 && shared / union >= NEAR_DUPLICATE_SIMILARITY;
  });
}

export interface SanitizeBulletsResult {
  bullets: string[];
  droppedUngrounded: number;
}

export function sanitizeTailoredBullets(
  rawBullets: string[],
  sourceText: string,
  extraTechTerms: Iterable<string> = [],
): SanitizeBulletsResult {
  const sourceNumbers = extractNumberTokens(sourceText);
  const seen = new Set<string>();
  const bullets: string[] = [];
  const bulletWords: Set<string>[] = [];
  const techTerms = [...extraTechTerms];
  let droppedUngrounded = 0;

  for (const raw of rawBullets) {
    const bullet = cleanBulletText(raw);
    if (!bullet) continue;
    const dedupeKey = bullet.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    if (
      !hasOnlyGroundedNumbers(bullet, sourceNumbers) ||
      findUngroundedTech(bullet, sourceText, techTerms).length > 0 ||
      hasUnsupportedClaim(bullet, sourceText)
    ) {
      droppedUngrounded += 1;
      continue;
    }
    const words = contentWords(bullet);
    if (isNearDuplicate(words, bulletWords)) continue;
    seen.add(dedupeKey);
    bulletWords.push(words);
    bullets.push(bullet);
    if (bullets.length >= CV_MAX_BULLETS_PER_ENTITY) break;
  }

  return { bullets, droppedUngrounded };
}

function cleanBulletText(raw: string): string {
  const cleaned = collapseWhitespace(raw.replace(/^\s*(?:[-•*▪●]|\d+[.)])\s+/, ''));
  return cleaned.length > CV_MAX_BULLET_CHARS
    ? `${cleaned.slice(0, CV_MAX_BULLET_CHARS - 1).trimEnd()}…`
    : cleaned;
}

function fallbackBullets(items: string[], max = CV_MAX_BULLETS_PER_ENTITY): string[] {
  return items
    .map((item) => collapseWhitespace(item))
    .filter((item) => item.length > 0)
    .slice(0, max);
}

const MIN_SHARED_WORDS = 2;

/**
 * The cited facts that share wording with the bullet. When the model cites a wrong number, the
 * closest fact is used instead, so the owner always sees a source that matches the sentence.
 */
function findSupportingFacts(bullet: LlmCvBullet, facts: CvFact[]): string[] {
  const words = contentWords(bullet.text);
  const sharedWith = (text: string) =>
    [...contentWords(text)].filter((word) => words.has(word)).length;
  const citedIds = new Set(bullet.factIds.map((id) => /F\d+$/.exec(id.trim())?.[0]));
  const cited = facts.filter(
    (fact) => citedIds.has(fact.id) && sharedWith(fact.text) >= MIN_SHARED_WORDS,
  );
  if (cited.length > 0) return cited.map((fact) => fact.text);
  const [closest] = facts
    .map((fact) => ({ text: fact.text, shared: sharedWith(fact.text) }))
    .sort((a, b) => b.shared - a.shared);
  return closest && closest.shared > MIN_SHARED_WORDS ? [closest.text] : [];
}

const MAX_FACT_AS_BULLET_CHARS = 200;

/** A rewrite that lost the measured result is weaker than the owner's own sentence. */
function restoreMeasuredFact(bullet: string, facts: string[]): string {
  if (/\d/.test(bullet)) return bullet;
  const measured = facts.find(
    (fact) => MEASURED_RESULT.test(fact) && fact.length <= MAX_FACT_AS_BULLET_CHARS,
  );
  return measured ?? bullet;
}

interface GroundedBullets {
  bullets: string[];
  sources: CvBulletSource[];
  dropped: number;
}

/**
 * Keep the bullets that cite a real fact of their own entity and say nothing those facts do not
 * support. `extraSource` is the tech stack, but only where the owner did all the work.
 */
function groundBullets(
  sourceId: string,
  raw: LlmCvBullet[],
  facts: CvFact[],
  extraSource: string[],
  techVocabulary: Set<string>,
  max: number,
): GroundedBullets {
  const cited = raw
    .map((bullet) => ({ text: bullet.text, facts: findSupportingFacts(bullet, facts) }))
    .filter((bullet) => bullet.facts.length > 0);
  const { bullets, droppedUngrounded } = sanitizeTailoredBullets(
    cited.map((bullet) => bullet.text),
    [...facts.map((fact) => fact.text), ...extraSource].join(' \n '),
    techVocabulary,
  );
  const factsByBullet = new Map(
    cited.map((bullet) => [cleanBulletText(bullet.text), bullet.facts] as const),
  );
  const kept = [
    ...new Set(
      bullets.slice(0, max).map((bullet) => {
        const recorded = restoreMeasuredFact(bullet, factsByBullet.get(bullet) ?? []);
        factsByBullet.set(recorded, factsByBullet.get(bullet) ?? []);
        return recorded;
      }),
    ),
  ];
  return {
    bullets: kept,
    sources: kept.map((bullet) => ({ sourceId, bullet, facts: factsByBullet.get(bullet) ?? [] })),
    dropped: raw.length - cited.length + droppedUngrounded,
  };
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

export interface AssembleCvOptions {
  structuredJd?: StructuredJd;
  snapshotHash?: string;
  now?: Date;
  extraWarnings?: string[];
}

export interface AssembleCvResult {
  content: CvContent;
  warnings: string[];
}

/**
 * Build a `CvContent` document whose factual fields are copied verbatim from the
 * profile snapshot. The LLM draft only contributes the tailored headline/summary,
 * relevance ordering, inclusion flags, tailoring notes, and number-grounded bullets (`DEC-056`).
 */
export function assembleCvContent(
  snapshot: ProfileSnapshot,
  draft: LlmTailoredCvDraft,
  options?: AssembleCvOptions,
): AssembleCvResult {
  const profile = snapshot.profile;
  if (!profile) {
    throw AppError.badRequest(
      'PROFILE_REQUIRED',
      'Create your Profile before generating a tailored CV.',
    );
  }

  const now = options?.now ?? new Date();
  const warnings: string[] = [...(options?.extraWarnings ?? [])];
  const grounded = new Set<string>([profile.id]);
  const groundedSourceText = profileGroundedSourceText(snapshot, now);
  const profileNumbers = extractNumberTokens(groundedSourceText);
  const portfolioText = [groundedSourceText, ...snapshot.skills.map((s) => s.name)].join(' \n ');
  const techVocabulary = new Set<string>(
    [
      ...snapshot.skills.map((skill) => skill.name),
      ...(options?.structuredJd?.requirements ?? [])
        .filter((req) => req.category === 'TECHNICAL_SKILL')
        .flatMap((req) => req.keywords),
    ].flatMap((label) => [...techTermsOf(label)]),
  );

  const draftItemsIncluded =
    snapshot.skills.filter((s) => s.status === 'DRAFT').length +
    snapshot.experiences.filter((e) => e.status === 'DRAFT').length +
    snapshot.projects.filter((p) => p.status === 'DRAFT').length +
    snapshot.education.filter((e) => e.status === 'DRAFT').length +
    snapshot.certifications.filter((c) => c.status === 'DRAFT').length;
  if (draftItemsIncluded > 0) {
    warnings.push(
      `Includes ${draftItemsIncluded} DRAFT portfolio item(s) not yet published on your public site.`,
    );
  }

  // Header (verbatim profile facts; optional tailored headline is seniority- & number-checked)
  const links = Object.entries(profile.socialLinks)
    .filter((entry): entry is [string, string] => {
      const value = entry[1];
      return typeof value === 'string' && /^https?:\/\//i.test(value);
    })
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, url]) => ({ label: humanizeLinkLabel(key), url: url.trim() }));

  let headline = profile.headline;
  if (draft.headline) {
    const candidateHeadline = collapseWhitespace(draft.headline);
    if (candidateHeadline) {
      const cappedHeadline =
        candidateHeadline.length > CV_MAX_HEADLINE_CHARS
          ? `${candidateHeadline.slice(0, CV_MAX_HEADLINE_CHARS - 1).trimEnd()}…`
          : candidateHeadline;
      const inflatedWord = containsUnverifiedSeniority(cappedHeadline, groundedSourceText);
      if (inflatedWord) {
        warnings.push(
          `Kept your original headline because the draft introduced an unverified seniority term ("${inflatedWord}").`,
        );
      } else if (!hasOnlyGroundedNumbers(cappedHeadline, profileNumbers)) {
        warnings.push(
          'Kept your original headline because the draft included ungrounded numbers.',
        );
      } else if (
        findUngroundedTech(cappedHeadline, portfolioText, techVocabulary).length > 0 ||
        hasUnsupportedClaim(cappedHeadline, portfolioText)
      ) {
        warnings.push(
          'Kept your original headline because the draft claimed something absent from your portfolio.',
        );
      } else {
        headline = cappedHeadline;
      }
    }
  }

  // Summary (LLM prose, number-grounded against the profile, falling back to bioShort)
  const summarySentences = splitSentences(
    collapseWhitespace(
      // A stray adjective is not worth losing the whole sentence.
      /\benterprise\b/i.test(portfolioText)
        ? draft.summary
        : draft.summary.replace(/\benterprise(?:-grade)?\s+/gi, ''),
    ),
  );
  const keptSentences = summarySentences.filter(
    (sentence) => !hasCliche(sentence) && !hasUnsupportedClaim(sentence, portfolioText),
  );
  if (keptSentences.length > 0 && keptSentences.length < summarySentences.length) {
    warnings.push(
      `Removed ${summarySentences.length - keptSentences.length} generic or unsupported sentence(s) from the summary.`,
    );
  }
  const factsByEntity = buildCvFacts(snapshot);
  const proof = draft.summaryProof;
  const proofProject = snapshot.projects.find((project) => project.id === proof?.sourceId);
  const proofExperience = snapshot.experiences.find((exp) => exp.id === proof?.sourceId);
  const proofSentence =
    proof && (proofProject || proofExperience)
      ? groundBullets(
          proof.sourceId,
          [proof],
          factsByEntity.get(proof.sourceId) ?? [],
          // The sentence names its project or employer, so those words are allowed too.
          proofProject
            ? [proofProject.title, ...(isSoloProject(proofProject) ? proofProject.techStack : [])]
            : [proofExperience!.company, ...proofExperience!.techStack],
          techVocabulary,
          1,
        ).bullets[0]
      : undefined;
  let summary = [
    ...keptSentences,
    ...(proofSentence ? [/[.!?]$/.test(proofSentence) ? proofSentence : `${proofSentence}.`] : []),
  ].join(' ');
  // Models call anyone with a degree entry a graduate, even while the degree is still in progress.
  if (snapshot.education.length > 0 && snapshot.education.every((edu) => edu.isCurrent)) {
    summary = summary.replace(/\bgraduate\b/gi, 'student');
  }
  if (summary.length > CV_MAX_SUMMARY_CHARS) {
    summary = `${summary.slice(0, CV_MAX_SUMMARY_CHARS - 1).trimEnd()}…`;
  }
  if (!summary) {
    summary = collapseWhitespace(profile.bioShort) || profile.headline;
    warnings.push('The model returned no usable summary; used the profile short bio instead.');
  } else if (!hasOnlyGroundedNumbers(summary, profileNumbers)) {
    summary = collapseWhitespace(profile.bioShort) || profile.headline;
    warnings.push(
      'Model summary contained numbers not present in your portfolio; reverted to the profile short bio.',
    );
  }

  const summaryTech = findUngroundedTech(summary, portfolioText, techVocabulary);
  if (summaryTech.length > 0) {
    summary = collapseWhitespace(profile.bioShort) || profile.headline;
    warnings.push(
      `Model summary claimed technologies absent from your portfolio (${summaryTech.join(', ')}); reverted to the profile short bio.`,
    );
  }

  // Skills: relevance order from the model, names/proficiency from the snapshot.
  // EXPLORING skills are isolated into a "Familiar / Exploring" group. Groups keep the order of
  // their most relevant skill, so that group can come first when the JD is about those skills.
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
  // A skill the JD names must not be missing just because the model overlooked it.
  const jdTechTerms = new Set(
    (options?.structuredJd?.requirements ?? [])
      .filter((req) => req.category === 'TECHNICAL_SKILL')
      .flatMap((req) => req.keywords)
      .flatMap((keyword) => [...techTermsOf(keyword)])
      .filter((term) => !isGenericTechConcept(term)),
  );
  for (const skill of snapshot.skills) {
    if (seenSkill.has(skill.id) || orderedSkillIds.includes(skill.id)) continue;
    if ([...techTermsOf(skill.name)].some((term) => jdTechTerms.has(term))) {
      orderedSkillIds.push(skill.id);
    }
  }

  const skillGroups = new Map<string, CvContent['skills'][number]['items']>();
  for (const id of orderedSkillIds) {
    const skill = skillById.get(id)!;
    const item = { sourceId: skill.id, name: skill.name, proficiency: skill.proficiency };
    grounded.add(skill.id);
    const category =
      skill.proficiency === 'EXPLORING' ? 'Familiar / Exploring' : skill.category;
    skillGroups.set(category, [...(skillGroups.get(category) ?? []), item]);
  }
  const skills = [...skillGroups.entries()].map(([category, items]) => ({ category, items }));

  // Experiences (reverse-chronological snapshot order)
  const expDrafts = indexDraftEntries(
    draft.experiences,
    new Set(snapshot.experiences.map((exp) => exp.id)),
    warnings,
    'experience',
  );
  const bulletSources: CvBulletSource[] = [];
  let droppedBullets = 0;
  const experiences = snapshot.experiences.map((exp) => {
    const entry = expDrafts.get(exp.id);
    const sanitized = groundBullets(
      exp.id,
      entry?.tailoredBullets ?? [],
      factsByEntity.get(exp.id) ?? [],
      exp.techStack,
      techVocabulary,
      CV_MAX_EXPERIENCE_BULLETS,
    );
    droppedBullets += sanitized.dropped;
    bulletSources.push(...sanitized.sources);
    const summaryFallback = stripMarkdownNoise(exp.summary, CV_MAX_BULLET_CHARS);
    const achievementFallback = fallbackBullets(exp.achievements, CV_MAX_EXPERIENCE_BULLETS);
    const tailoredBullets =
      sanitized.bullets.length > 0
        ? sanitized.bullets
        : achievementFallback.length > 0
          ? achievementFallback
          : summaryFallback
            ? [summaryFallback]
            : [];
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

  // Projects: respect LLM relevance ordering, keep included items first, and sort techStack by JD/skill relevance
  const projectById = new Map(snapshot.projects.map((project) => [project.id, project]));
  const projectDrafts = indexDraftEntries(
    draft.projects,
    new Set(projectById.keys()),
    warnings,
    'project',
  );
  const orderedProjectIds: string[] = [...projectDrafts.keys()];
  for (const project of snapshot.projects) {
    if (!projectDrafts.has(project.id)) {
      orderedProjectIds.push(project.id);
    }
  }

  const relevanceTerms = new Set<string>();
  for (const id of orderedSkillIds) {
    const skill = skillById.get(id);
    if (skill) relevanceTerms.add(skill.name.toLowerCase());
  }
  if (options?.structuredJd) {
    for (const req of options.structuredJd.requirements) {
      if (req.category === 'APPLICATION_PROCESS' || req.category === 'JOB_OVERVIEW') continue;
      for (const kw of req.keywords) {
        const cleaned = kw.trim().toLowerCase();
        if (cleaned) relevanceTerms.add(cleaned);
      }
    }
  }

  const assembledProjects = orderedProjectIds.map((projectId) => {
    const project = projectById.get(projectId)!;
    const entry = projectDrafts.get(project.id);
    const sanitized = groundBullets(
      project.id,
      entry?.tailoredBullets ?? [],
      factsByEntity.get(project.id) ?? [],
      isSoloProject(project) ? project.techStack : [],
      techVocabulary,
      CV_MAX_PROJECT_BULLETS,
    );
    droppedBullets += sanitized.dropped;
    bulletSources.push(...sanitized.sources);
    const summaryFallback = stripMarkdownNoise(project.summary, CV_MAX_BULLET_CHARS);
    const contributionFallback = fallbackBullets(project.contributions, CV_MAX_PROJECT_BULLETS);
    const tailoredBullets =
      sanitized.bullets.length > 0
        ? sanitized.bullets
        : contributionFallback.length > 0
          ? contributionFallback
          : summaryFallback
            ? [summaryFallback]
            : [];
    grounded.add(project.id);

    const techStack =
      relevanceTerms.size > 0
        ? [
            ...project.techStack.filter((tech) => relevanceTerms.has(tech.trim().toLowerCase())),
            ...project.techStack.filter((tech) => !relevanceTerms.has(tech.trim().toLowerCase())),
          ]
        : [...project.techStack];

    return {
      sourceId: project.id,
      title: project.title,
      role: project.role,
      techStack: techStack.slice(0, CV_MAX_TECH_STACK),
      url: normalizeHttpUrlOrNull(project.liveUrl) ?? normalizeHttpUrlOrNull(project.repoUrl),
      tailoredBullets,
      // Without a draft entry, keep only featured projects to avoid an overlong CV.
      included: entry?.include ?? project.featured,
    };
  });
  const projects = [
    ...assembledProjects.filter((p) => p.included),
    ...assembledProjects.filter((p) => !p.included),
  ].map((project, index) => ({
    ...project,
    included: project.included && index < CV_MAX_INCLUDED_PROJECTS,
  }));

  if (droppedBullets > 0) {
    warnings.push(
      `Dropped ${droppedBullets} bullet(s) that your own recorded work does not support.`,
    );
  }

  if (options?.structuredJd?.requirements.some((req) => req.category === 'LANGUAGE')) {
    warnings.push(
      'This JD includes a language requirement — add your language proficiency in the Languages section.',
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
      headline,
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
    tailoringMeta: {
      strategyNotes: sanitizeShortList(draft.tailoringNotes, 6, 240),
      targetedKeywords: sanitizeShortList(
        draft.targetedKeywords.filter((keyword) => {
          const supported = expandTechTerms(extractKnownTech(portfolioText));
          return [...techTermsOf(keyword)].some(
            (term) => supported.has(term) || textMentionsTerm(portfolioText, term),
          );
        }),
        25,
        60,
      ),
      warnings: [...warnings],
      draftItemsIncluded,
      bulletSources,
      ...(options?.snapshotHash ? { profileSnapshotHash: options.snapshotHash } : {}),
    },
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
    hiringStatus: structuredJd.hiringStatus,
    targetTimeline: structuredJd.targetTimeline,
    region: structuredJd.region,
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
  const resultByReqId = new Map(
    (report.requirementResults ?? []).map((item) => [item.reqId, item]),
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
    partial: report.partialMatches.map((req) => {
      const result = resultByReqId.get(req.reqId);
      return {
        reqId: req.reqId,
        statement: req.statement,
        partialReason: req.partialReason,
        missingAspect: req.missingAspect,
        supportingSourceIds: result ? toSourceIds(result.evidenceIds) : [],
      };
    }),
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
  snapshot: ProfileSnapshot;
  now?: Date;
  structuredJd: StructuredJd;
  report: CompatibilityReport | null;
  provider?: LlmProvider;
}): Promise<GenerateCvDraftResult> {
  const prompt = buildTailoredCvPrompt({
    profileContext: formatCvProfileContext(input.snapshot, input.now),
    structuredJdJson: buildCvStructuredJdInput(input.structuredJd),
    analysisGuidanceJson: buildCvAnalysisGuidance(input.report),
  });
  const provider = input.provider ?? getLlmProvider();

  const result = await provider.generateStructured({
    task: 'TAILORED_CV',
    schemaName: 'LlmTailoredCvDraft',
    schema: LlmTailoredCvDraftSchema,
    systemPrompt: prompt.systemPrompt,
    userPrompt: prompt.userPrompt,
    promptVersion: prompt.promptVersion,
    modelTier: 'primary',
    temperature: 0.2,
    maxOutputTokens: 6144,
  });

  return { draft: result.data, usage: result.usage };
}
