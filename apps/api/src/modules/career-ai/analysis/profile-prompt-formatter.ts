import type { ProfileAiDigestContent, ProfileContextMode } from '@tara/contracts';
import { computeMergedExperienceMonths, isInternshipRole } from '../../insights/deterministic-analyzer.js';
import type { ProfileSnapshot } from './profile-snapshot.port.js';

export function estimateTokenCount(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * Strip Markdown images, link URLs, code fences, and excessive whitespace,
 * then truncate cleanly at a word boundary without corrupting technical terms.
 */
export function stripMarkdownNoise(text: string, maxChars: number): string {
  const cleaned = text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/```[a-zA-Z0-9_-]*\s*/g, ' ')
    .replace(/```/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/[*_`~>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleaned.length <= maxChars) {
    return cleaned;
  }

  const sliced = cleaned.slice(0, maxChars);
  const lastSpace = sliced.lastIndexOf(' ');
  const cutoff = lastSpace > Math.floor(maxChars * 0.7) ? lastSpace : maxChars;
  return `${sliced.slice(0, cutoff).trim()}...`;
}

export function formatPeriod(
  startDate: string | null,
  endDate: string | null,
  isCurrent: boolean,
): string {
  const start = startDate ?? '?';
  const end = isCurrent ? 'Present' : (endDate ?? '?');
  return `${start}..${end}`;
}

/**
 * Deterministic total professional experience (overlapping roles merged) so the LLM
 * never has to add up date ranges itself when judging years/seniority requirements.
 */
export function formatExperienceTotalLine(snapshot: ProfileSnapshot, now: Date): string {
  const dated = snapshot.experiences.filter(
    (exp): exp is typeof exp & { startDate: string } =>
      exp.startDate !== null && (exp.isCurrent || exp.endDate !== null),
  );
  const undatedCount = snapshot.experiences.length - dated.length;
  const months = dated.length > 0 ? computeMergedExperienceMonths(dated, now) : 0;
  const years = (months / 12).toFixed(1);
  const undatedNote =
    undatedCount > 0 ? `; ${undatedCount} role(s) without complete dates excluded` : '';
  const internships = dated.filter((exp) => isInternshipRole(exp.role));
  const internshipNote =
    internships.length > 0
      ? `; of which internships ${computeMergedExperienceMonths(internships, now)} months, professional (non-internship) ${computeMergedExperienceMonths(
          dated.filter((exp) => !isInternshipRole(exp.role)),
          now,
        )} months`
      : '';
  return `EXPERIENCE TOTAL (deterministic, overlaps merged, as of ${now.toISOString().slice(0, 10)}): ${years} years (${months} months) across ${dated.length} dated role(s)${internshipNote}${undatedNote}`;
}

/** Case-study text shared across all projects, so evaluation sees the proof, not a teaser. */
const PROJECT_DESCRIPTION_BUDGET_CHARS = 14_000;
const PROJECT_DESCRIPTION_MAX_CHARS = 5_000;
const PROJECT_DESCRIPTION_MIN_CHARS = 700;

const draftTag = (status: string): string => (status === 'DRAFT' ? ' [DRAFT]' : '');

/**
 * Format the owner's `ProfileSnapshot` (optionally enriched with a `ProfileAiDigestContent`)
 * into a dense, human- and LLM-readable context string that cuts prompt tokens by ~50-70%
 * while preserving 100% of canonical UUID anchors (`id`) for evidence grounding.
 */
export function formatCompactProfileContext(
  snapshot: ProfileSnapshot,
  digest?: ProfileAiDigestContent | null,
  options?: { now?: Date },
): string {
  const now = options?.now ?? new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const sections: string[] = [];

  if (snapshot.profile) {
    const p = snapshot.profile;
    const headerMeta = [p.fullName, p.headline, p.location, p.openToWork ? 'Open to work' : null]
      .filter(Boolean)
      .join(' | ');
    const lines: string[] = [`PROFILE [id:${p.id}]: ${headerMeta}`];

    if (digest && digest.coreDomains.length > 0) {
      lines.push(`Core Domains: ${digest.coreDomains.join(', ')}`);
    }

    if (digest && digest.bioFacts.length > 0) {
      lines.push('Bio Facts:');
      for (const fact of digest.bioFacts) {
        lines.push(`- ${fact}`);
      }
    } else {
      lines.push(`Summary: ${stripMarkdownNoise(p.bioShort, 400)}`);
      const bioLongClean = stripMarkdownNoise(p.bioLong, 2_000);
      if (bioLongClean) {
        lines.push(`Details: ${bioLongClean}`);
      }
    }

    const links = formatSocialLinksForExport(p.socialLinks).filter((link) => link.includes('http'));
    if (links.length > 0) {
      lines.push(`Links: ${links.join(' | ')}`);
    }

    sections.push(lines.join('\n'));
  }

  if (snapshot.skills.length > 0) {
    const grouped = new Map<string, string[]>();
    for (const skill of snapshot.skills) {
      const star = skill.featured ? '*' : '';
      const entry = `${skill.name}${star} (${skill.proficiency}|${skill.id})${draftTag(skill.status)}`;
      const list = grouped.get(skill.category);
      if (list) {
        list.push(entry);
      } else {
        grouped.set(skill.category, [entry]);
      }
    }

    const lines = ['SKILLS (*=core stack):'];
    for (const [category, entries] of grouped.entries()) {
      lines.push(`- ${category}: ${entries.join(', ')}`);
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.experiences.length > 0) {
    const lines = [formatExperienceTotalLine(snapshot, now), 'EXPERIENCES:'];
    for (const exp of snapshot.experiences) {
      const meta = [
        formatPeriod(exp.startDate, exp.endDate, exp.isCurrent),
        exp.location,
        exp.workMode,
      ]
        .filter(Boolean)
        .join(', ');
      lines.push(`- [id:${exp.id}] ${exp.role} @ ${exp.company} (${meta})${draftTag(exp.status)}`);
      if (exp.techStack.length > 0) {
        lines.push(`  Tech: ${exp.techStack.join(', ')}`);
      }
      const cleanSummary = stripMarkdownNoise(exp.summary, 1_500);
      if (cleanSummary) {
        lines.push(`  Summary: ${cleanSummary}`);
      }
      if (exp.achievements.length > 0) {
        lines.push(`  Achievements: ${exp.achievements.join(' | ')}`);
      }
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.projects.length > 0) {
    const digestByProjectId = new Map(
      (digest?.projectDigests ?? []).map((item) => [item.sourceId, item.keyFacts]),
    );

    const descriptionLimit = Math.max(
      PROJECT_DESCRIPTION_MIN_CHARS,
      Math.min(
        PROJECT_DESCRIPTION_MAX_CHARS,
        Math.floor(PROJECT_DESCRIPTION_BUDGET_CHARS / snapshot.projects.length),
      ),
    );
    const lines = ['PROJECTS:'];
    for (const proj of snapshot.projects) {
      const metaParts = [
        proj.context,
        proj.organization ? `org: ${proj.organization}` : null,
        proj.role ? `role: ${proj.role}` : null,
        proj.teamSize ? `team: ${proj.teamSize}` : null,
        proj.startDate || proj.endDate || proj.isCurrent
          ? formatPeriod(proj.startDate, proj.endDate, proj.isCurrent)
          : null,
      ].filter(Boolean);

      lines.push(`- [id:${proj.id}] ${proj.title} (${metaParts.join(', ')})${draftTag(proj.status)}`);
      const links = [
        proj.liveUrl ? `live ${proj.liveUrl}` : null,
        proj.repoUrl ? `repo ${proj.repoUrl}` : null,
      ].filter(Boolean);
      if (links.length > 0) {
        lines.push(`  Links: ${links.join(' | ')}`);
      }
      if (proj.techStack.length > 0) {
        lines.push(`  Tech: ${proj.techStack.join(', ')}`);
      }
      lines.push(`  Summary: ${stripMarkdownNoise(proj.summary, 600)}`);
      if (proj.contributions.length > 0) {
        lines.push(`  Contributions: ${proj.contributions.join(' | ')}`);
      }

      const keyFacts = digestByProjectId.get(proj.id);
      if (keyFacts && keyFacts.length > 0) {
        lines.push(`  Key Facts: ${keyFacts.join(' | ')}`);
      } else {
        const cleanDesc = stripMarkdownNoise(proj.description, descriptionLimit);
        if (cleanDesc) {
          lines.push(`  Description: ${cleanDesc}`);
        }
      }
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.education.length > 0) {
    const lines = ['EDUCATION:'];
    for (const edu of snapshot.education) {
      const degreeLabel = edu.fieldOfStudy
        ? `${edu.degree} in ${edu.fieldOfStudy}`
        : edu.degree;
      lines.push(
        `- [id:${edu.id}] ${degreeLabel} — ${edu.institution} (${formatPeriod(edu.startDate, edu.endDate, edu.isCurrent)})${draftTag(edu.status)}`,
      );
      if (edu.highlights.length > 0) {
        lines.push(`  Highlights: ${edu.highlights.join(' | ')}`);
      }
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.certifications.length > 0) {
    const lines = ['CERTIFICATIONS:'];
    for (const cert of snapshot.certifications) {
      const isExpired = cert.expiryDate !== null && cert.expiryDate < todayIso;
      const dates = [
        cert.issueDate ? `issued ${cert.issueDate}` : null,
        cert.expiryDate ? `exp ${cert.expiryDate}` : null,
        isExpired ? 'EXPIRED' : null,
      ]
        .filter(Boolean)
        .join(', ');
      lines.push(
        `- [id:${cert.id}] ${cert.name} — ${cert.issuer}${dates ? ` (${dates})` : ''}${draftTag(cert.status)}`,
      );
    }
    sections.push(lines.join('\n'));
  }

  return sections.join('\n\n');
}

function cleanExternalProse(text: string): string {
  return text.replace(/\r\n/g, '\n').trim();
}

function formatSocialLinksForExport(socialLinks: Record<string, unknown>): string[] {
  const entries: string[] = [];
  for (const [key, value] of Object.entries(socialLinks)) {
    if (typeof value === 'string' && value.trim()) {
      entries.push(`${key}: ${value.trim()}`);
    }
  }
  return entries;
}

/**
 * Format the owner's `ProfileSnapshot` (optionally enriched with `ProfileAiDigestContent`)
 * into clean, human-readable Markdown for external AI assistants.
 * Never emits internal database UUIDs.
 */
export function formatExternalProfileMarkdown(
  snapshot: ProfileSnapshot,
  digest: ProfileAiDigestContent | null,
  options: {
    mode: ProfileContextMode;
    redactPii?: boolean;
    now?: Date;
  },
): string {
  const now = options.now ?? new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const redactPii = options.redactPii ?? false;
  const isFull = options.mode === 'full';
  const sections: string[] = [];

  if (snapshot.profile) {
    const p = snapshot.profile;
    const lines: string[] = ['## Candidate Profile'];
    const headerMeta = [
      p.fullName,
      p.headline,
      p.location,
      p.openToWork ? 'Open to Work' : null,
    ]
      .filter(Boolean)
      .join(' | ');
    lines.push(headerMeta);

    if (!redactPii) {
      const contactParts: string[] = [];
      if (p.contactEmail) contactParts.push(`Email: ${p.contactEmail}`);
      contactParts.push(...formatSocialLinksForExport(p.socialLinks));
      if (contactParts.length > 0) {
        lines.push(`- Contact & Links: ${contactParts.join(' | ')}`);
      }
    }

    if (!isFull && digest && digest.coreDomains.length > 0) {
      lines.push(`- Core Domains: ${digest.coreDomains.join(', ')}`);
    }

    if (!isFull && digest && digest.bioFacts.length > 0) {
      lines.push('- Bio Facts:');
      for (const fact of digest.bioFacts) {
        lines.push(`  - ${fact}`);
      }
    } else {
      if (p.bioShort.trim()) {
        lines.push(`- Summary: ${isFull ? cleanExternalProse(p.bioShort) : stripMarkdownNoise(p.bioShort, 360)}`);
      }
      if (p.bioLong.trim()) {
        const bioLongText = isFull ? cleanExternalProse(p.bioLong) : stripMarkdownNoise(p.bioLong, 600);
        if (bioLongText) {
          lines.push(isFull ? `\n${bioLongText}` : `- Details: ${bioLongText}`);
        }
      }
    }

    sections.push(lines.join('\n'));
  }

  if (snapshot.skills.length > 0) {
    const grouped = new Map<string, string[]>();
    for (const skill of snapshot.skills) {
      const star = skill.featured ? ' [Core Stack]' : '';
      const draftTag = skill.status === 'DRAFT' ? ' [DRAFT]' : '';
      const entry = `${skill.name} (${skill.proficiency}${star}${draftTag})`;
      const list = grouped.get(skill.category);
      if (list) {
        list.push(entry);
      } else {
        grouped.set(skill.category, [entry]);
      }
    }

    const lines = ['## Skills'];
    for (const [category, entries] of grouped.entries()) {
      lines.push(`- **${category}:** ${entries.join(', ')}`);
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.experiences.length > 0) {
    const lines = ['## Work Experience', formatExperienceTotalLine(snapshot, now)];
    for (const exp of snapshot.experiences) {
      const meta = [
        formatPeriod(exp.startDate, exp.endDate, exp.isCurrent),
        exp.location,
        exp.workMode,
      ]
        .filter(Boolean)
        .join(', ');
      const draftTag = exp.status === 'DRAFT' ? ' [DRAFT]' : '';
      lines.push(`### ${exp.role} — ${exp.company} (${meta})${draftTag}`);
      if (exp.techStack.length > 0) {
        lines.push(`- Tech Stack: ${exp.techStack.join(', ')}`);
      }
      const summaryText = isFull
        ? cleanExternalProse(exp.summary)
        : stripMarkdownNoise(exp.summary, 420);
      if (summaryText) {
        lines.push(`- Summary: ${summaryText}`);
      }
      if (exp.achievements.length > 0) {
        lines.push('- Achievements:');
        for (const achievement of exp.achievements) {
          lines.push(`  - ${achievement}`);
        }
      }
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.projects.length > 0) {
    const digestByProjectId = new Map(
      (digest?.projectDigests ?? []).map((item) => [item.sourceId, item.keyFacts]),
    );

    const lines = ['## Projects'];
    for (const proj of snapshot.projects) {
      const metaParts = [
        proj.context,
        proj.organization ? `org: ${proj.organization}` : null,
        proj.role ? `role: ${proj.role}` : null,
        proj.teamSize ? `team: ${proj.teamSize}` : null,
        proj.startDate || proj.endDate || proj.isCurrent
          ? formatPeriod(proj.startDate, proj.endDate, proj.isCurrent)
          : null,
        proj.featured ? 'Featured' : null,
      ].filter(Boolean);
      const draftTag = proj.status === 'DRAFT' ? ' [DRAFT]' : '';

      lines.push(`### ${proj.title} (${metaParts.join(', ')})${draftTag}`);
      if (proj.techStack.length > 0) {
        lines.push(`- Tech Stack: ${proj.techStack.join(', ')}`);
      }
      if (!redactPii) {
        const urls = [
          proj.liveUrl ? `Live: ${proj.liveUrl}` : null,
          proj.repoUrl ? `Repo: ${proj.repoUrl}` : null,
        ].filter(Boolean);
        if (urls.length > 0) {
          lines.push(`- Links: ${urls.join(' | ')}`);
        }
      }

      const summaryText = isFull
        ? cleanExternalProse(proj.summary)
        : stripMarkdownNoise(proj.summary, 280);
      if (summaryText) {
        lines.push(`- Summary: ${summaryText}`);
      }

      if (proj.contributions.length > 0) {
        lines.push('- Key Contributions:');
        for (const contribution of proj.contributions) {
          lines.push(`  - ${contribution}`);
        }
      }

      const keyFacts = !isFull ? digestByProjectId.get(proj.id) : undefined;
      if (keyFacts && keyFacts.length > 0) {
        lines.push('- Key Facts:');
        for (const fact of keyFacts) {
          lines.push(`  - ${fact}`);
        }
      } else if (proj.description.trim()) {
        const descText = isFull
          ? cleanExternalProse(proj.description)
          : stripMarkdownNoise(proj.description, 450);
        if (descText) {
          lines.push(isFull ? `- Description:\n${descText}` : `- Description: ${descText}`);
        }
      }
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.education.length > 0) {
    const lines = ['## Education'];
    for (const edu of snapshot.education) {
      const degreeLabel = edu.fieldOfStudy
        ? `${edu.degree} in ${edu.fieldOfStudy}`
        : edu.degree;
      const draftTag = edu.status === 'DRAFT' ? ' [DRAFT]' : '';
      lines.push(
        `- **${degreeLabel}** — ${edu.institution} (${formatPeriod(edu.startDate, edu.endDate, edu.isCurrent)})${draftTag}`,
      );
      for (const highlight of edu.highlights) {
        lines.push(`  - ${highlight}`);
      }
    }
    sections.push(lines.join('\n'));
  }

  if (snapshot.certifications.length > 0) {
    const lines = ['## Certifications'];
    for (const cert of snapshot.certifications) {
      const isExpired = cert.expiryDate !== null && cert.expiryDate < todayIso;
      const metaParts = [
        cert.issueDate ? `issued ${cert.issueDate}` : null,
        cert.expiryDate ? `exp ${cert.expiryDate}` : null,
        isExpired ? 'EXPIRED' : null,
        !redactPii && cert.credentialId ? `ID: ${cert.credentialId}` : null,
        !redactPii && cert.credentialUrl ? `URL: ${cert.credentialUrl}` : null,
      ].filter(Boolean);
      const draftTag = cert.status === 'DRAFT' ? ' [DRAFT]' : '';
      lines.push(
        `- **${cert.name}** — ${cert.issuer}${metaParts.length > 0 ? ` (${metaParts.join(', ')})` : ''}${draftTag}`,
      );
    }
    sections.push(lines.join('\n'));
  }

  if (sections.length === 0) {
    return 'No portfolio profile data recorded yet.';
  }

  return sections.join('\n\n');
}
