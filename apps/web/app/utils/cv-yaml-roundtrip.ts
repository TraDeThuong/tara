import {
  CvContentSchema,
  CvEditableYamlPatchSchema,
  type CvContent,
  type SkillDto,
  type SkillProficiency,
} from '@tara/contracts';
import { parse } from 'yaml';
import { toImportIssues, toYaml, type ImportIssue } from './structured-import';

export type CvYamlPatchResult =
  | { status: 'empty' }
  | { status: 'invalid'; issues: ImportIssue[] }
  | {
      status: 'valid';
      nextContent: CvContent;
      changes: string[];
      warnings: string[];
    };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Extract the inner YAML/JSON block when the user pastes a full external AI reply
 * containing fenced markdown code blocks (e.g. ```yaml ... ```).
 */
export function extractStructuredYamlBlock(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';

  const fencedMatches = Array.from(
    trimmed.matchAll(/```([a-zA-Z0-9_-]*)[ \t]*\r?\n([\s\S]*?)```/g),
  );
  if (fencedMatches.length === 0) {
    return trimmed;
  }

  const preferred =
    fencedMatches.find((m) => /^(ya?ml|json)$/i.test(m[1] ?? '')) ?? fencedMatches[0];
  return (preferred?.[2] ?? trimmed).trim();
}

function expKey(index: number): string {
  return `exp-${index + 1}`;
}

function projKey(index: number): string {
  return `proj-${index + 1}`;
}

function eduKey(index: number): string {
  return `edu-${index + 1}`;
}

function certKey(index: number): string {
  return `cert-${index + 1}`;
}

/**
 * Serialize only the editable, non-factual fields of `CvContent` into a clean YAML
 * document with stable anchor keys (`exp-1`, `proj-1`, ...) for safe round-tripping.
 */
export function serializeCvEditableYaml(content: CvContent): string {
  const payload = {
    headline: content.header.headline,
    summary: content.summary,
    skills: content.skills.map((group) => ({
      category: group.category,
      items: group.items.map((item) => item.name),
    })),
    experiences: content.experiences.map((exp, index) => ({
      key: expKey(index),
      label: `${exp.role} @ ${exp.company} (${exp.period})`,
      included: exp.included,
      tailoredBullets: [...exp.tailoredBullets],
    })),
    projects: content.projects.map((proj, index) => ({
      key: projKey(index),
      label: `${proj.title}${proj.role ? ` (${proj.role})` : ''}`,
      included: proj.included,
      tailoredBullets: [...proj.tailoredBullets],
    })),
    education: content.education.map((edu, index) => ({
      key: eduKey(index),
      label: `${edu.degree}${edu.fieldOfStudy ? ` in ${edu.fieldOfStudy}` : ''} — ${edu.institution} (${edu.period})`,
      included: edu.included,
      highlights: [...edu.highlights],
    })),
    certifications: content.certifications.map((cert, index) => ({
      key: certKey(index),
      label: `${cert.name} — ${cert.issuer} (${cert.date})`,
      included: cert.included,
    })),
    languages: content.languages.map((lang) => ({
      name: lang.name,
      level: lang.level,
    })),
  };

  return toYaml(payload, {
    header:
      'TARA CV Editable YAML (Fact-Firewall)\nEdit headline, summary, skills (from your portfolio), included flags, bullets, highlights, and languages.\nKeep every key (exp-1, proj-1, ...) intact. Do not add employer names, dates, URLs, or source IDs.',
    hints: {
      headline: 'Tailored role headline (keep truthful to your experience)',
      summary: 'Concise professional summary tailored to the target JD',
      skills: 'Group existing portfolio skills; unknown skill names are rejected',
      experiences: 'Keep key unchanged; edit included and tailoredBullets',
      projects: 'Keep key unchanged; edit included and tailoredBullets',
      education: 'Keep key unchanged; edit included and highlights',
      certifications: 'Keep key unchanged; toggle included true/false',
    },
  });
}

function cleanStrings(items: string[]): string[] {
  return items.map((item) => item.trim()).filter((item) => item.length > 0);
}

function arraysEqual(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, idx) => value === b[idx]);
}

function applyKeyedPatch<
  TPatch extends { key: string; included?: boolean },
  TTarget extends { included: boolean },
>(
  patches: TPatch[] | undefined,
  targets: TTarget[],
  prefix: string,
  sectionPath: string,
  issues: ImportIssue[],
  onMatch: (patch: TPatch, target: TTarget) => boolean,
): number {
  if (!patches) return 0;

  const byKey = new Map<string, TTarget>();
  targets.forEach((target, index) => {
    byKey.set(`${prefix}-${index + 1}`, target);
  });

  const seenKeys = new Set<string>();
  let updatedCount = 0;

  patches.forEach((patch, index) => {
    const key = patch.key.trim();
    if (seenKeys.has(key)) {
      issues.push({
        path: `${sectionPath}.${index}.key`,
        message: `Duplicate key "${key}". Each entry key may appear at most once.`,
      });
      return;
    }
    seenKeys.add(key);

    const target = byKey.get(key);
    if (!target) {
      const validList = Array.from(byKey.keys()).join(', ') || 'none';
      issues.push({
        path: `${sectionPath}.${index}.key`,
        message: `Unknown key "${key}". Allowed keys: ${validList}.`,
      });
      return;
    }

    let changed = false;
    if (patch.included !== undefined && patch.included !== target.included) {
      target.included = patch.included;
      changed = true;
    }
    if (onMatch(patch, target)) {
      changed = true;
    }
    if (changed) {
      updatedCount += 1;
    }
  });

  return updatedCount;
}

/**
 * Parse a pasted YAML/JSON patch (or fenced reply from an external AI), enforce the
 * Fact-Firewall schema + portfolio skill grounding, and return an updated `CvContent`.
 */
export function parseAndApplyCvYamlPatch(
  rawText: string,
  current: CvContent,
  portfolioSkills: SkillDto[] = [],
): CvYamlPatchResult {
  const extracted = extractStructuredYamlBlock(rawText);
  if (!extracted) {
    return { status: 'empty' };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = parse(extracted, { prettyErrors: true, uniqueKeys: true });
  } catch (err) {
    return {
      status: 'invalid',
      issues: [
        {
          path: '',
          message: err instanceof Error ? err.message : 'Unable to parse YAML/JSON text.',
        },
      ],
    };
  }

  if (!isPlainObject(parsedRaw)) {
    return {
      status: 'invalid',
      issues: [
        {
          path: '',
          message: 'Expected a YAML object matching the CV editable patch structure.',
        },
      ],
    };
  }

  const schemaResult = CvEditableYamlPatchSchema.safeParse(parsedRaw);
  if (!schemaResult.success) {
    return {
      status: 'invalid',
      issues: toImportIssues(schemaResult.error),
    };
  }

  const patch = schemaResult.data;
  const next = JSON.parse(JSON.stringify(current)) as CvContent;
  const issues: ImportIssue[] = [];
  const changes: string[] = [];
  const warnings: string[] = [];

  if (patch.headline !== undefined && patch.headline !== next.header.headline) {
    next.header.headline = patch.headline;
    changes.push('Headline updated');
  }

  if (patch.summary !== undefined && patch.summary !== next.summary) {
    next.summary = patch.summary;
    changes.push('Summary updated');
  }

  if (patch.skills !== undefined) {
    const allowedSkills = new Map<
      string,
      { sourceId: string; name: string; proficiency: SkillProficiency }
    >();

    for (const group of current.skills) {
      for (const item of group.items) {
        allowedSkills.set(item.name.trim().toLowerCase(), {
          sourceId: item.sourceId,
          name: item.name,
          proficiency: item.proficiency,
        });
      }
    }
    for (const skill of portfolioSkills) {
      const key = skill.name.trim().toLowerCase();
      if (!allowedSkills.has(key)) {
        allowedSkills.set(key, {
          sourceId: skill.id,
          name: skill.name,
          proficiency: skill.proficiency,
        });
      }
    }

    const mappedGroups: CvContent['skills'] = [];
    let droppedEmptyGroups = 0;

    patch.skills.forEach((group, groupIdx) => {
      const seenInGroup = new Set<string>();
      const items: CvContent['skills'][number]['items'] = [];

      group.items.forEach((rawSkillName, itemIdx) => {
        const lookupKey = rawSkillName.trim().toLowerCase();
        const resolved = allowedSkills.get(lookupKey);
        if (!resolved) {
          issues.push({
            path: `skills.${groupIdx}.items.${itemIdx}`,
            message: `Unknown skill "${rawSkillName}". Only skills present in your portfolio are allowed (fact firewall).`,
          });
          return;
        }
        if (seenInGroup.has(lookupKey)) return;
        seenInGroup.add(lookupKey);
        items.push({ ...resolved });
      });

      if (items.length === 0) {
        droppedEmptyGroups += 1;
        return;
      }

      mappedGroups.push({
        category: group.category.trim(),
        items,
      });
    });

    if (droppedEmptyGroups > 0) {
      warnings.push(
        `${droppedEmptyGroups} empty skill group(s) were omitted.`,
      );
    }

    if (JSON.stringify(mappedGroups) !== JSON.stringify(current.skills)) {
      next.skills = mappedGroups;
      changes.push(`Skills updated (${mappedGroups.length} categories)`);
    }
  }

  const expUpdates = applyKeyedPatch(
    patch.experiences,
    next.experiences,
    'exp',
    'experiences',
    issues,
    (expPatch, target) => {
      if (expPatch.tailoredBullets === undefined) return false;
      const cleaned = cleanStrings(expPatch.tailoredBullets);
      if (arraysEqual(cleaned, target.tailoredBullets)) return false;
      target.tailoredBullets = cleaned;
      return true;
    },
  );
  if (expUpdates > 0) {
    changes.push(`${expUpdates} experience(s) updated`);
  }

  const projUpdates = applyKeyedPatch(
    patch.projects,
    next.projects,
    'proj',
    'projects',
    issues,
    (projPatch, target) => {
      if (projPatch.tailoredBullets === undefined) return false;
      const cleaned = cleanStrings(projPatch.tailoredBullets);
      if (arraysEqual(cleaned, target.tailoredBullets)) return false;
      target.tailoredBullets = cleaned;
      return true;
    },
  );
  if (projUpdates > 0) {
    changes.push(`${projUpdates} project(s) updated`);
  }

  const eduUpdates = applyKeyedPatch(
    patch.education,
    next.education,
    'edu',
    'education',
    issues,
    (eduPatch, target) => {
      if (eduPatch.highlights === undefined) return false;
      const cleaned = cleanStrings(eduPatch.highlights);
      if (arraysEqual(cleaned, target.highlights)) return false;
      target.highlights = cleaned;
      return true;
    },
  );
  if (eduUpdates > 0) {
    changes.push(`${eduUpdates} education entry(ies) updated`);
  }

  const certUpdates = applyKeyedPatch(
    patch.certifications,
    next.certifications,
    'cert',
    'certifications',
    issues,
    () => false,
  );
  if (certUpdates > 0) {
    changes.push(`${certUpdates} certification(s) updated`);
  }

  if (patch.languages !== undefined) {
    const nextLanguages = patch.languages
      .map((lang) => ({
        name: lang.name.trim(),
        level: lang.level?.trim() ? lang.level.trim() : null,
      }))
      .filter((lang) => lang.name.length > 0);
    if (JSON.stringify(nextLanguages) !== JSON.stringify(current.languages)) {
      next.languages = nextLanguages;
      changes.push(`Languages updated (${nextLanguages.length})`);
    }
  }

  if (issues.length > 0) {
    return { status: 'invalid', issues };
  }

  const finalCheck = CvContentSchema.safeParse(next);
  if (!finalCheck.success) {
    return {
      status: 'invalid',
      issues: toImportIssues(finalCheck.error),
    };
  }

  return {
    status: 'valid',
    nextContent: finalCheck.data,
    changes,
    warnings,
  };
}
