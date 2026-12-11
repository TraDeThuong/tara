import type { CvContent } from '@tara/contracts';

/** Keep user-authored inline text on a single line so it cannot break Markdown structure. */
function inline(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function joinDefined(parts: Array<string | null | undefined>, separator: string): string {
  return parts
    .map((part) => (part ? inline(part) : ''))
    .filter((part) => part.length > 0)
    .join(separator);
}

function bulletLines(items: string[]): string[] {
  return items
    .map((item) => inline(item))
    .filter((item) => item.length > 0)
    .map((item) => `- ${item}`);
}

/**
 * Deterministic Markdown rendering of a `CvContent` document for Copy / Download.
 * Only items with `included: true` are rendered; identical input yields identical output.
 */
export function formatCvMarkdown(content: CvContent): string {
  const blocks: string[] = [];

  const header = content.header;
  const contactLine = joinDefined(
    [
      header.email,
      header.location,
      ...header.links.map((link) => `[${inline(link.label)}](${inline(link.url)})`),
    ],
    ' · ',
  );
  blocks.push(
    [`# ${inline(header.fullName)}`, `**${inline(header.headline)}**`, contactLine]
      .filter((line) => line.length > 0)
      .join('\n\n'),
  );

  if (content.summary.trim()) {
    blocks.push(`## Summary\n\n${inline(content.summary)}`);
  }

  const skillLines = content.skills
    .filter((group) => group.items.length > 0)
    .map(
      (group) =>
        `- **${inline(group.category)}:** ${group.items.map((item) => inline(item.name)).join(', ')}`,
    );
  if (skillLines.length > 0) {
    blocks.push(`## Skills\n\n${skillLines.join('\n')}`);
  }

  const experiences = content.experiences.filter((item) => item.included);
  if (experiences.length > 0) {
    const entries = experiences.map((exp) =>
      [
        `### ${inline(exp.role)} — ${inline(exp.company)}`,
        `*${joinDefined([exp.period, exp.location], ' · ')}*`,
        ...bulletLines(exp.tailoredBullets),
      ].join('\n'),
    );
    blocks.push(`## Experience\n\n${entries.join('\n\n')}`);
  }

  const projects = content.projects.filter((item) => item.included);
  if (projects.length > 0) {
    const entries = projects.map((project) => {
      const meta = joinDefined(
        [
          project.techStack.length > 0
            ? `Tech: ${project.techStack.map((tech) => inline(tech)).join(', ')}`
            : null,
          project.url,
        ],
        ' · ',
      );
      return [
        `### ${joinDefined([project.title, project.role], ' — ')}`,
        meta ? `*${meta}*` : '',
        ...bulletLines(project.tailoredBullets),
      ]
        .filter((line) => line.length > 0)
        .join('\n');
    });
    blocks.push(`## Projects\n\n${entries.join('\n\n')}`);
  }

  const education = content.education.filter((item) => item.included);
  if (education.length > 0) {
    const entries = education.map((edu) =>
      [
        `### ${joinDefined([edu.degree, edu.fieldOfStudy], ', ')} — ${inline(edu.institution)}`,
        `*${inline(edu.period)}*`,
        ...bulletLines(edu.highlights),
      ].join('\n'),
    );
    blocks.push(`## Education\n\n${entries.join('\n\n')}`);
  }

  const certifications = content.certifications.filter((item) => item.included);
  if (certifications.length > 0) {
    const lines = certifications.map(
      (cert) => `- **${inline(cert.name)}** — ${inline(cert.issuer)} (${inline(cert.date)})`,
    );
    blocks.push(`## Certifications\n\n${lines.join('\n')}`);
  }

  if (content.languages.length > 0) {
    const lines = content.languages.map((lang) =>
      lang.level ? `- ${inline(lang.name)} — ${inline(lang.level)}` : `- ${inline(lang.name)}`,
    );
    blocks.push(`## Languages\n\n${lines.join('\n')}`);
  }

  return `${blocks.join('\n\n')}\n`;
}
