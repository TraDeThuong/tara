import { CvContentSchema, type CvContent } from '@tara/contracts';

function cleanList(items: string[]): string[] {
  return items.map((item) => item.trim()).filter((item) => item.length > 0);
}

function nullableTrim(value: string | null): string | null {
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Normalize editor state (which keeps raw, unfiltered line/comma splits so the
 * caret stays stable while typing) into a clean `CvContent` for preview and save.
 */
export function normalizeCvContent(content: CvContent): CvContent {
  return {
    ...content,
    header: {
      fullName: content.header.fullName.trim(),
      headline: content.header.headline.trim(),
      email: nullableTrim(content.header.email),
      location: nullableTrim(content.header.location),
      links: content.header.links
        .map((link) => ({ label: link.label.trim(), url: link.url.trim() }))
        .filter((link) => link.label.length > 0 && link.url.length > 0),
    },
    summary: content.summary.trim(),
    skills: content.skills
      .map((group) => ({ ...group, category: group.category.trim() }))
      .filter((group) => group.items.length > 0),
    experiences: content.experiences.map((exp) => ({
      ...exp,
      company: exp.company.trim(),
      role: exp.role.trim(),
      period: exp.period.trim(),
      location: nullableTrim(exp.location),
      tailoredBullets: cleanList(exp.tailoredBullets),
    })),
    projects: content.projects.map((project) => ({
      ...project,
      title: project.title.trim(),
      role: nullableTrim(project.role),
      url: nullableTrim(project.url),
      techStack: cleanList(project.techStack),
      tailoredBullets: cleanList(project.tailoredBullets),
    })),
    education: content.education.map((edu) => ({
      ...edu,
      institution: edu.institution.trim(),
      degree: edu.degree.trim(),
      fieldOfStudy: nullableTrim(edu.fieldOfStudy),
      period: edu.period.trim(),
      highlights: cleanList(edu.highlights),
    })),
    certifications: content.certifications.map((cert) => ({
      ...cert,
      name: cert.name.trim(),
      issuer: cert.issuer.trim(),
      date: cert.date.trim(),
    })),
    languages: content.languages
      .map((lang) => ({ name: lang.name.trim(), level: nullableTrim(lang.level) }))
      .filter((lang) => lang.name.length > 0),
  };
}

const bulletsToText = (bullets: string[]) => cleanList(bullets).map((bullet) => `• ${bullet}`);

function joinLines(lines: Array<string | null | undefined>): string {
  return lines.filter((line) => line?.trim()).join('\n');
}

export function experienceToText(exp: CvContent['experiences'][number]): string {
  return joinLines([`${exp.role} — ${exp.company}`, exp.period, ...bulletsToText(exp.tailoredBullets)]);
}

export function projectToText(project: CvContent['projects'][number]): string {
  return joinLines([
    project.title,
    project.role,
    cleanList(project.techStack).join(', '),
    project.url,
    ...bulletsToText(project.tailoredBullets),
  ]);
}

export function skillsToText(skills: CvContent['skills']): string {
  return joinLines(
    skills.map((group) => `${group.category}: ${group.items.map((item) => item.name).join(', ')}`),
  );
}

/** Human-readable first validation issue, or `null` when the content is valid. */
export function validateCvContent(content: CvContent): string | null {
  const result = CvContentSchema.safeParse(content);
  if (result.success) return null;
  const issue = result.error.issues[0];
  if (!issue) return 'CV content is invalid.';
  const path = issue.path.map((part) => (typeof part === 'number' ? `#${part + 1}` : String(part)));
  return `${path.join(' › ') || 'CV'}: ${issue.message}`;
}

/** Return a trimmed URL only when it uses `http://` or `https://`. */
export function safeHttpUrl(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : undefined;
}

export function cvMarkdownFileName(fullName: string, versionNumber: number): string {
  const base = fullName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return `${base || 'cv'}-v${versionNumber}.md`;
}
