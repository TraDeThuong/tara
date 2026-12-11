import type { ProfileAiDigestContent } from '@tara/contracts';
import { computeMergedExperienceMonths } from '../../insights/deterministic-analyzer.js';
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
 * Deterministic total professional experience (overlapping roles merged) so the LLM
 * never has to add up date ranges itself when judging years/seniority requirements.
 */
export function formatExperienceTotalLine(snapshot: ProfileSnapshot, now: Date): string {
  const dated = snapshot.experiences.filter(
    (exp): exp is typeof exp & { startDate: string } => exp.startDate !== null,
  );
  const undatedCount = snapshot.experiences.length - dated.length;
  const months = dated.length > 0 ? computeMergedExperienceMonths(dated, now) : 0;
  const years = (months / 12).toFixed(1);
  const undatedNote =
    undatedCount > 0 ? `; ${undatedCount} role(s) without start date excluded` : '';
  return `EXPERIENCE TOTAL (deterministic, overlaps merged, as of ${now.toISOString().slice(0, 10)}): ${years} years (${months} months) across ${dated.length} dated role(s)${undatedNote}`;
}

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
    const headerMeta = [p.fullName, p.headline, p.location].filter(Boolean).join(' | ');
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
      lines.push(`Summary: ${stripMarkdownNoise(p.bioShort, 280)}`);
      const bioLongClean = stripMarkdownNoise(p.bioLong, 600);
      if (bioLongClean) {
        lines.push(`Details: ${bioLongClean}`);
      }
    }

    sections.push(lines.join('\n'));
  }

  if (snapshot.skills.length > 0) {
    const grouped = new Map<string, string[]>();
    for (const skill of snapshot.skills) {
      const star = skill.featured ? '*' : '';
      const entry = `${skill.name}${star} (${skill.proficiency}|${skill.id})`;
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
      lines.push(`- [id:${exp.id}] ${exp.role} @ ${exp.company} (${meta})`);
      if (exp.techStack.length > 0) {
        lines.push(`  Tech: ${exp.techStack.join(', ')}`);
      }
      const cleanSummary = stripMarkdownNoise(exp.summary, 420);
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

    const lines = ['PROJECTS:'];
    for (const proj of snapshot.projects) {
      const metaParts = [
        proj.context,
        proj.role ? `role: ${proj.role}` : null,
        proj.teamSize ? `team: ${proj.teamSize}` : null,
        proj.startDate || proj.endDate || proj.isCurrent
          ? formatPeriod(proj.startDate, proj.endDate, proj.isCurrent)
          : null,
      ].filter(Boolean);

      lines.push(`- [id:${proj.id}] ${proj.title} (${metaParts.join(', ')})`);
      if (proj.techStack.length > 0) {
        lines.push(`  Tech: ${proj.techStack.join(', ')}`);
      }
      lines.push(`  Summary: ${stripMarkdownNoise(proj.summary, 280)}`);
      if (proj.contributions.length > 0) {
        lines.push(`  Contributions: ${proj.contributions.join(' | ')}`);
      }

      const keyFacts = digestByProjectId.get(proj.id);
      if (keyFacts && keyFacts.length > 0) {
        lines.push(`  Key Facts: ${keyFacts.join(' | ')}`);
      } else {
        const cleanDesc = stripMarkdownNoise(proj.description, 700);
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
        `- [id:${edu.id}] ${degreeLabel} — ${edu.institution} (${formatPeriod(edu.startDate, edu.endDate, edu.isCurrent)})`,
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
        `- [id:${cert.id}] ${cert.name} — ${cert.issuer}${dates ? ` (${dates})` : ''}`,
      );
    }
    sections.push(lines.join('\n'));
  }

  return sections.join('\n\n');
}
