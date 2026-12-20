/**
 * Deterministic evidence-strength rules (`DEC-064`). The LLM proposes a status; these
 * rules may only lower it, never raise it.
 */
import type {
  EvidenceItem,
  EvidenceSourceType,
  JdRequirementCategory,
  RequirementMatchStatus,
  SkillProficiency,
  StructuredRequirement,
} from '@tara/contracts';
import {
  expandTechTerms,
  extractKnownTech,
  techTermsOf,
  textMentionsTerm,
} from '../../../shared/tech/tech-terms.js';
import {
  computeMergedExperienceMonths,
  isInternshipRole,
} from '../../insights/deterministic-analyzer.js';
import type { ProfileSnapshot } from './profile-snapshot.port.js';

/** Average keyword support a technical requirement needs before MATCHED is accepted. */
const MATCHED_MIN_KEYWORD_SUPPORT = 0.75;

export interface RuleOutcome {
  status: RequirementMatchStatus;
  /** Null when the model status was accepted unchanged. */
  reason: string | null;
}

// ---------------------------------------------------------------------------
// Profile evidence index
// ---------------------------------------------------------------------------

interface EvidenceEntity {
  text: string;
  terms: Set<string>;
  /** Experience, project, education and certification records prove use; skills and bio only claim it. */
  applied: boolean;
}

export interface ProfileEvidenceIndex {
  entities: Map<string, EvidenceEntity>;
  skills: Array<{ terms: Set<string>; proficiency: SkillProficiency }>;
  totalMonths: number;
  professionalMonths: number;
  hasUndatedExperience: boolean;
  expiredCertificationIds: Set<string>;
}

export function buildProfileEvidenceIndex(
  snapshot: ProfileSnapshot,
  sourceTextIndex: Map<string, string>,
  now: Date,
): ProfileEvidenceIndex {
  const entities = new Map<string, EvidenceEntity>();
  const add = (id: string, applied: boolean, labels: string[] = []) => {
    const text = sourceTextIndex.get(id) ?? '';
    entities.set(id, {
      text,
      applied,
      terms: expandTechTerms([
        ...labels.flatMap((label) => [...techTermsOf(label)]),
        ...extractKnownTech(text),
      ]),
    });
  };

  if (snapshot.profile) add(snapshot.profile.id, false);
  snapshot.skills.forEach((skill) => add(skill.id, false, [skill.name]));
  snapshot.experiences.forEach((exp) => add(exp.id, true, exp.techStack));
  snapshot.projects.forEach((project) => add(project.id, true, project.techStack));
  snapshot.education.forEach((edu) => add(edu.id, true));
  snapshot.certifications.forEach((cert) => add(cert.id, true, [cert.name]));

  const dated = snapshot.experiences.filter(
    (exp): exp is typeof exp & { startDate: string } =>
      exp.startDate !== null && (exp.isCurrent || exp.endDate !== null),
  );
  const todayIso = now.toISOString().slice(0, 10);

  return {
    entities,
    skills: snapshot.skills.map((skill) => ({
      terms: techTermsOf(skill.name),
      proficiency: skill.proficiency,
    })),
    totalMonths: computeMergedExperienceMonths(dated, now),
    professionalMonths: computeMergedExperienceMonths(
      dated.filter((exp) => !isInternshipRole(exp.role)),
      now,
    ),
    hasUndatedExperience: dated.length < snapshot.experiences.length,
    expiredCertificationIds: new Set(
      snapshot.certifications
        .filter((cert) => cert.expiryDate !== null && cert.expiryDate < todayIso)
        .map((cert) => cert.id),
    ),
  };
}

function entitySupports(entity: EvidenceEntity, terms: Set<string>): boolean {
  for (const term of terms) {
    if (entity.terms.has(term) || textMentionsTerm(entity.text, term)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Keyword support
// ---------------------------------------------------------------------------

const INTRODUCTORY_WORDS =
  /\b(?:familiar(?:ity)?|basics?|exposure|awareness|introductory|beginner|willing(?:ness)?|eager)\b|(?<!\p{L})(?:cơ bản|làm quen|nhập môn)(?!\p{L})/iu;
const DEMANDING_WORDS = /\b(?:strong|solid|proficien\w*|expert\w*|deep|advanced|fluen\w*|production)\b|(?<!\p{L})(?:thành thạo|vững|chuyên sâu|nâng cao)(?!\p{L})/iu;

/**
 * Only the opening words set the level of the whole requirement ("Familiarity with Docker",
 * "SQL basics"); "database basics" buried in a demanding sentence must not relax the rest.
 */
function acceptsIntroductoryLevel(statement: string): boolean {
  // JDs mix composed and decomposed Vietnamese accents. Vietnamese also needs more words to get to
  // the level: "Có hiểu biết cơ bản về Docker".
  const text = statement.trim().normalize('NFC');
  const wordCount = /[ăâđêôơưạ-ỹ]/i.test(text) ? 6 : 4;
  const opening = text.split(/\s+/).slice(0, wordCount).join(' ');
  return INTRODUCTORY_WORDS.test(opening) && !DEMANDING_WORDS.test(text);
}

/**
 * How well the portfolio backs one keyword:
 * 1 = demonstrated in real work/study, 0.5 = only self-declared or marked EXPLORING, 0 = absent.
 */
export function keywordSupport(
  keyword: string,
  index: ProfileEvidenceIndex,
  acceptsIntroductory = false,
): 0 | 0.5 | 1 {
  const terms = techTermsOf(keyword);
  if (terms.size === 0) return 0;
  let applied = false;
  let declared = false;
  for (const entity of index.entities.values()) {
    if (!entitySupports(entity, terms)) continue;
    if (entity.applied) applied = true;
    else declared = true;
  }
  if (!applied && !declared) return 0;
  if (acceptsIntroductory) return 1;

  const direct = index.skills.filter((skill) => [...skill.terms].some((term) => terms.has(term)));
  const onlyExploring =
    direct.length > 0 && direct.every((skill) => skill.proficiency === 'EXPLORING');
  return applied && !onlyExploring ? 1 : 0.5;
}

/**
 * Keywords written as one plain "A, B, or C" list. The JD extractor sometimes leaves `anyOfKeywords`
 * empty for these, which would demand every alternative. Any other word between two keywords
 * (such as "and") ends the list, so only unmistakable alternatives are returned.
 */
function findOrList(statement: string, keywords: string[]): string[] {
  const positions = keywords
    .flatMap((keyword) => {
      const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const match = new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').exec(statement);
      return match ? [{ keyword, start: match.index, end: match.index + match[0].length }] : [];
    })
    .sort((a, b) => a.start - b.start);

  let list: typeof positions = [];
  for (const current of positions) {
    const previous = list.at(-1);
    const between = previous ? statement.slice(previous.end, current.start) : '';
    if (previous && /^\s*,?\s*(?:or|hoặc)\s+$/i.test(between.normalize('NFC'))) {
      return [...list, current].map((item) => item.keyword);
    }
    list = previous && /^\s*[,/]\s*$/.test(between) ? [...list, current] : [current];
  }
  return [];
}

/** Alternatives inside a requirement; legacy rows without the field fall back to its wording. */
export function resolveAnyOfKeywords(
  req: Pick<StructuredRequirement, 'statement' | 'keywords' | 'anyOfKeywords'>,
): string[] {
  if (req.anyOfKeywords?.length) return req.anyOfKeywords;
  if (req.anyOfKeywords) return findOrList(req.statement, req.keywords);
  return /\b(?:or|one of|such as|similar|equivalent|e\.g)\b/i.test(req.statement) ? req.keywords : [];
}

export interface RequirementKeywordSupport {
  average: number;
  byKeyword: Map<string, number>;
  missing: string[];
}

export function requirementKeywordSupport(
  req: Pick<StructuredRequirement, 'statement' | 'keywords' | 'anyOfKeywords'>,
  index: ProfileEvidenceIndex,
): RequirementKeywordSupport {
  const introductory = acceptsIntroductoryLevel(req.statement);
  const byKeyword = new Map<string, number>(
    req.keywords.map((keyword) => [keyword, keywordSupport(keyword, index, introductory)]),
  );
  const anyOf = resolveAnyOfKeywords(req);
  const anyOfSet = new Set(anyOf);
  const required = req.keywords.filter((keyword) => !anyOfSet.has(keyword));

  const slots = required.map((keyword) => byKeyword.get(keyword)!);
  if (anyOf.length > 0) {
    slots.push(Math.max(...anyOf.map((keyword) => byKeyword.get(keyword) ?? 0)));
  }
  const missing = required.filter((keyword) => byKeyword.get(keyword) === 0);
  if (anyOf.length > 0 && slots.at(-1) === 0) missing.push(`one of ${anyOf.join(' / ')}`);

  return {
    average: slots.length > 0 ? slots.reduce((sum, value) => sum + value, 0) / slots.length : 0,
    byKeyword,
    missing,
  };
}

// ---------------------------------------------------------------------------
// Years of experience
// ---------------------------------------------------------------------------

const UPPER_BOUND_YEARS =
  /(?:\b(?:under|below|less than|fewer than|up to|no more than|not more than|at most|max(?:imum)?(?: of)?|within(?: the last)?)|<=?|dưới|không quá|tối đa)\s*\d+(?:\.\d+)?\s*(?:years?|yrs?|năm)/giu;
const MIN_YEARS = /(\d+(?:\.\d+)?)\s*(?:\+|(?:-|–|to)\s*\d+(?:\.\d+)?)?\s*\+?\s*(?:years?|yrs?|năm)/iu;

export function hasUpperBoundYears(statement: string): boolean {
  return new RegExp(UPPER_BOUND_YEARS.source, 'iu').test(statement);
}

/** Minimum years demanded by a statement ("3+ years", "1-2 years"); null when none is stated. */
export function parseMinimumYears(statement: string): number | null {
  const match = MIN_YEARS.exec(statement.replace(UPPER_BOUND_YEARS, ' '));
  const years = match ? Number(match[1]) : 0;
  return years > 0 && years <= 30 ? years : null;
}

/** Entry gates are honoured only where a gate is plausible, so core skills can never be unscored. */
const ENTRY_CONDITION_CATEGORIES: ReadonlySet<JdRequirementCategory> = new Set([
  'WORK_EXPERIENCE',
  'SENIORITY',
  'ELIGIBILITY_LOCATION',
  'OTHER',
]);

export function isEntryConditionRequirement(
  req: Pick<StructuredRequirement, 'category' | 'statement' | 'isEntryCondition'>,
): boolean {
  if (req.category === 'ELIGIBILITY_LOCATION') return true;
  if (!ENTRY_CONDITION_CATEGORIES.has(req.category)) return false;
  if (parseMinimumYears(req.statement) !== null) return false;
  return req.isEntryCondition === true || hasUpperBoundYears(req.statement);
}

// ---------------------------------------------------------------------------
// Status rules
// ---------------------------------------------------------------------------

/**
 * "Less than N years" gates are arithmetic, so recorded dates decide them instead of the LLM.
 * Returns null when the statement is not such a gate or the dates are incomplete.
 */
export function evaluateMaximumYearsGate(
  req: StructuredRequirement,
  index: ProfileEvidenceIndex,
): { status: RequirementMatchStatus; note: string } | null {
  if (req.category === 'ELIGIBILITY_LOCATION' || !isEntryConditionRequirement(req)) return null;
  const bound = new RegExp(UPPER_BOUND_YEARS.source, 'iu').exec(req.statement);
  if (!bound || index.hasUndatedExperience) return null;
  const limit = Number(/\d+(?:\.\d+)?/.exec(bound[0])![0]);
  const within = index.professionalMonths <= limit * 12;
  return {
    status: within ? 'MATCHED' : 'NOT_MET',
    note: `Recorded professional (non-internship) experience is ${index.professionalMonths} month(s); the limit is ${limit} year(s).`,
  };
}

const ALLOWED_PROOF_SOURCES: Partial<Record<JdRequirementCategory, EvidenceSourceType[]>> = {
  WORK_EXPERIENCE: ['EXPERIENCE'],
  SENIORITY: ['EXPERIENCE'],
  RESPONSIBILITY: ['EXPERIENCE', 'PROJECT'],
  PROJECT_EXPERIENCE: ['PROJECT', 'EXPERIENCE'],
  EDUCATION: ['EDUCATION'],
  CERTIFICATION: ['CERTIFICATION', 'EDUCATION'],
  LANGUAGE: ['CERTIFICATION', 'EDUCATION', 'EXPERIENCE'],
};

const WEAK_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'that', 'this', 'are', 'able', 'ability', 'good', 'strong',
  'work', 'working', 'team', 'teams', 'skill', 'skills', 'experience', 'people', 'various', 'other',
  'candidate', 'candidates', 'years', 'plus', 'clear', 'developer', 'full', 'into', 'your', 'our',
  'least', 'well', 'have', 'full-stack', 'ideas', 'things', 'when', 'what', 'how', 'use', 'using',
]);

function relevanceStems(text: string): Set<string> {
  const normalized = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\b(?:hcmc|hcm|tp\.?\s*hcm|sai\s?gon|hồ chí minh|ho chi minh)(?:\s+city)?/gu, ' hochiminh ')
    .replace(/\b(?:viet\s?nam(?:ese)?|việt nam)\b/gu, ' vietnam ');
  const words = normalized.match(/[\p{L}\p{N}][\p{L}\p{N}+#\-]*/gu) ?? [];
  return new Set(
    words
      .filter((word) => word.length >= 4 && !WEAK_WORDS.has(word))
      .map((word) => (word.length > 6 ? word.slice(0, 6) : word)),
  );
}

/** Do the quotes share at least one meaningful word with the requirement? */
function quotesShareWording(req: StructuredRequirement, evidence: EvidenceItem[]): boolean {
  const target = relevanceStems([req.statement, ...req.keywords].join(' '));
  return evidence.some((item) =>
    [...relevanceStems(item.quotedSnippet)].some((stem) => target.has(stem)),
  );
}

const STATUS_RANK: Partial<Record<RequirementMatchStatus, number>> = {
  NOT_MET: 0,
  NOT_EVIDENCED: 1,
  PARTIALLY_MATCHED: 2,
  MATCHED: 3,
};

/**
 * Lower a positive model status that its verified evidence cannot carry.
 * Only called for MATCHED / PARTIALLY_MATCHED with at least one verified evidence item.
 */
export function applyEvidenceRules(
  req: StructuredRequirement,
  modelStatus: RequirementMatchStatus,
  evidence: EvidenceItem[],
  index: ProfileEvidenceIndex,
): RuleOutcome {
  let status = modelStatus;
  const reasons: string[] = [];
  const cap = (next: RequirementMatchStatus, reason: string) => {
    if ((STATUS_RANK[next] ?? 0) < (STATUS_RANK[status] ?? 0)) {
      status = next;
      reasons.push(reason);
    }
  };
  const sources = new Set(evidence.map((item) => item.sourceType));

  // 1. Years: the merged career total is an upper bound for any "N years of X" claim.
  const minYears = ['WORK_EXPERIENCE', 'SENIORITY', 'TECHNICAL_SKILL'].includes(req.category)
    ? parseMinimumYears(req.statement)
    : null;
  if (minYears !== null) {
    const requiredMonths = minYears * 12;
    const have = `${index.totalMonths} month(s) recorded, ${index.professionalMonths} outside internships, ${requiredMonths} required`;
    if (index.totalMonths < requiredMonths * 0.5 && !index.hasUndatedExperience) {
      cap('NOT_MET', `Total experience is far below the required duration (${have}).`);
    } else if (index.professionalMonths < requiredMonths) {
      cap('PARTIALLY_MATCHED', `Experience duration does not fully reach the requirement (${have}).`);
    }
  }
  // 2. The proof must come from a record type that can actually prove this category.
  const allowed = ALLOWED_PROOF_SOURCES[req.category];
  if (allowed && !allowed.some((type) => sources.has(type))) {
    cap(
      'PARTIALLY_MATCHED',
      `Only ${[...sources].join('/')} evidence was cited; a full match needs ${allowed.join(' or ')} evidence.`,
    );
  }
  if (
    req.category === 'CERTIFICATION' &&
    evidence.every((item) => index.expiredCertificationIds.has(item.sourceId))
  ) {
    cap('PARTIALLY_MATCHED', 'The cited certification has expired.');
  }

  // 3. Technical claims: every demanded keyword needs demonstrated (not just declared) support.
  if (req.category === 'TECHNICAL_SKILL' && req.keywords.length > 0) {
    const support = requirementKeywordSupport(req, index);
    const keywordTerms = new Set(req.keywords.flatMap((keyword) => [...techTermsOf(keyword)]));
    const citesRelevantRecord = evidence.some((item) => {
      const entity = index.entities.get(item.sourceId);
      return entity !== undefined && entitySupports(entity, keywordTerms);
    });
    const onlyClaims = evidence.every(
      (item) => item.sourceType === 'SKILL' || item.sourceType === 'PROFILE',
    );
    if (!citesRelevantRecord && support.average === 0 && onlyClaims) {
      cap('NOT_EVIDENCED', 'The cited evidence does not mention any skill this requirement asks for.');
    } else if (!citesRelevantRecord) {
      cap('PARTIALLY_MATCHED', 'The cited evidence does not name the skills this requirement asks for.');
    } else if (support.average < MATCHED_MIN_KEYWORD_SUPPORT) {
      cap(
        'PARTIALLY_MATCHED',
        support.missing.length > 0
          ? `No portfolio evidence for: ${support.missing.join(', ')}.`
          : 'The skills are only listed or marked EXPLORING, not demonstrated in work or projects.',
      );
    }
  }

  // 4. Soft skills and interests: a quote about something else is an inference, not proof.
  if (req.category === 'SOFT_SKILL' || req.category === 'OTHER') {
    if (!quotesShareWording(req, evidence)) {
      cap('PARTIALLY_MATCHED', 'The quote does not mention this quality; it was only inferred by the model.');
    } else if (![...sources].some((type) => type !== 'PROFILE' && type !== 'SKILL')) {
      cap('PARTIALLY_MATCHED', 'This quality is only self-described, not demonstrated in a role or project.');
    }
  }

  // 5. Entry gates (availability, location, work authorization) must be stated, not assumed.
  if (
    isEntryConditionRequirement(req) &&
    !quotesShareWording(req, evidence)
  ) {
    cap('NOT_EVIDENCED', 'The quote does not address this entry condition; confirm it yourself.');
  }

  return { status, reason: reasons.length > 0 ? reasons.join(' ') : null };
}
