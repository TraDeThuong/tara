import {
  BulkCreateCertificationsBodySchema,
  BulkCreateEducationBodySchema,
  BulkCreateProjectsBodySchema,
  BulkCreateSkillsBodySchema,
  BulkCreateWorkExperiencesBodySchema,
  CertificationImportItemSchema,
  ContentStatusValues,
  ProjectContextValues,
  EducationImportItemSchema,
  PORTFOLIO_BULK_MAX_ITEMS,
  ProjectImportItemSchema,
  SKILL_FEATURED_MAX,
  SkillImportItemSchema,
  SkillProficiencyValues,
  WorkExperienceImportItemSchema,
  type CertificationImportItem,
  type CreateCertificationBody,
  type CreateEducationBody,
  type CreateProjectBody,
  type CreateSkillBody,
  type CreateWorkExperienceBody,
  type EducationImportItem,
  type ProjectImportItem,
  type SkillImportItem,
  type WorkExperienceImportItem,
} from '@tara/contracts';
import { toDateOnly, type ImportSchema } from '~/utils/structured-import';

/**
 * Per-entity configuration for the Admin CMS structured import (DEC-049).
 * Templates are typed against the contract input schema, so `pnpm typecheck`
 * fails as soon as a template drifts from the API contract.
 */
export interface StructuredImportConfig<TItem extends Record<string, unknown>> {
  entityLabel: string;
  pluralLabel: string;
  /** Strict single-item schema (no media fields). */
  schema: ImportSchema<TItem>;
  /** `{ items: [...] }` bulk body schema — the exact schema the API validates. */
  bulkSchema: ImportSchema<{ items: TItem[] }>;
  template: Record<string, unknown>;
  /** `# comment` shown above each key in copied templates. */
  hints: Partial<Record<keyof TItem & string, string>>;
  /** Keys joined to label a row in the bulk preview. */
  labelKeys: Array<keyof TItem & string>;
  /** Fields that stay in the form (uploaded to R2), mentioned under the editor. */
  mediaNote?: string;
}

export interface PortfolioImportConfig<TItem extends Record<string, unknown>, TSource>
  extends StructuredImportConfig<TItem> {
  /** Current form state → editable plain object for "Copy current data". */
  fromSource: (source: TSource) => Record<string, unknown>;
}

const STATUS_HINT = `${ContentStatusValues.join(' | ')} (default DRAFT)`;
const SORT_HINT = 'Lower numbers appear first (default 0)';
const DATE_HINT = 'YYYY-MM-DD';
const MARKDOWN_HINT = 'Markdown; keep the "|" and indent lines for multi-line text';

export const STRUCTURED_IMPORT_MAX_ITEMS = PORTFOLIO_BULK_MAX_ITEMS;

export const skillImportConfig: PortfolioImportConfig<SkillImportItem, CreateSkillBody> = {
  entityLabel: 'skill',
  pluralLabel: 'skills',
  schema: SkillImportItemSchema,
  bulkSchema: BulkCreateSkillsBodySchema,
  template: {
    name: 'TypeScript',
    category: 'Languages',
    proficiency: 'CORE',
    status: 'DRAFT',
    sortOrder: 0,
    featured: false,
  } satisfies SkillImportItem,
  hints: {
    name: 'Unique skill name',
    proficiency: SkillProficiencyValues.join(' | '),
    status: STATUS_HINT,
    sortOrder: SORT_HINT,
    featured: `Core Stack skill shown in the Hero (max ${SKILL_FEATURED_MAX} in total)`,
  },
  labelKeys: ['name', 'category'],
  fromSource: (s) => ({
    name: s.name,
    category: s.category,
    proficiency: s.proficiency,
    status: s.status,
    sortOrder: s.sortOrder,
    featured: s.featured,
  }),
};

export const workExperienceImportConfig: PortfolioImportConfig<
  WorkExperienceImportItem,
  CreateWorkExperienceBody
> = {
  entityLabel: 'experience',
  pluralLabel: 'experiences',
  schema: WorkExperienceImportItemSchema,
  bulkSchema: BulkCreateWorkExperiencesBodySchema,
  template: {
    company: 'Acme Corp',
    role: 'Senior Software Engineer',
    location: 'Ho Chi Minh City, Vietnam',
    workMode: 'Hybrid',
    startDate: '2023-01-01',
    endDate: null,
    isCurrent: true,
    summary: 'One or two sentences about the scope of the role.',
    achievements: [
      'Led the migration of the billing service to event-driven architecture.',
      'Cut p95 API latency by 40% through query and cache tuning.',
    ],
    techStack: ['TypeScript', 'Node.js', 'PostgreSQL'],
    status: 'DRAFT',
    sortOrder: 0,
  } satisfies WorkExperienceImportItem,
  hints: {
    workMode: 'Remote | Hybrid | On-site | null',
    startDate: DATE_HINT,
    endDate: `${DATE_HINT}, or null while isCurrent is true`,
    achievements: 'One bullet per line item (max 30)',
    status: STATUS_HINT,
    sortOrder: SORT_HINT,
  },
  labelKeys: ['role', 'company'],
  fromSource: (s) => ({
    company: s.company,
    role: s.role,
    location: s.location ?? null,
    workMode: s.workMode ?? null,
    startDate: toDateOnly(s.startDate),
    endDate: s.isCurrent ? null : (toDateOnly(s.endDate) ?? null),
    isCurrent: s.isCurrent,
    summary: s.summary,
    achievements: [...s.achievements],
    techStack: [...s.techStack],
    status: s.status,
    sortOrder: s.sortOrder,
  }),
};

export const projectImportConfig: PortfolioImportConfig<ProjectImportItem, CreateProjectBody> = {
  entityLabel: 'project',
  pluralLabel: 'projects',
  schema: ProjectImportItemSchema,
  bulkSchema: BulkCreateProjectsBodySchema,
  template: {
    title: 'TARA Portfolio Platform',
    slug: 'tara-portfolio-platform',
    summary: 'Personal portfolio and AI career assistant.',
    description: '## Overview\n\nWhat the project does and why it exists.\n\n## Highlights\n\n- Point one\n- Point two\n',
    role: 'Team Lead & Backend Developer',
    context: 'ACADEMIC',
    organization: 'University of Science – Capstone Project',
    teamSize: 4,
    contributions: [
      'Designed the PostgreSQL schema and migrations.',
      'Built JWT authentication and role-based access control.',
    ],
    startDate: '2024-02-01',
    endDate: '2024-06-30',
    isCurrent: false,
    techStack: ['Nuxt', 'Express', 'PostgreSQL'],
    repoUrl: 'https://github.com/you/repo',
    liveUrl: 'https://demo.example.com',
    demoAccessNote: 'Admin: demo-admin@example.com / Demo@123',
    videoUrl: null,
    featured: false,
    status: 'DRAFT',
    sortOrder: 0,
  } satisfies ProjectImportItem,
  hints: {
    slug: 'Unique, lowercase-kebab-case (used in /projects/<slug>)',
    summary: 'Max 500 characters',
    description: MARKDOWN_HINT,
    role: 'Your main role (in the team, for team projects), or null',
    context: `${ProjectContextValues.join(' | ')} (default PERSONAL)`,
    organization: 'School & course, company or client, or null',
    teamSize: 'Number of people; 1 or null means solo',
    contributions: 'What you personally did, one item per entry (max 30)',
    startDate: DATE_HINT,
    endDate: `${DATE_HINT}, or null while isCurrent is true`,
    demoAccessNote: 'Shown publicly — demo accounts only, never real credentials; or null',
    videoUrl: 'YouTube or Vimeo URL, or null',
    status: STATUS_HINT,
    sortOrder: SORT_HINT,
  },
  labelKeys: ['title', 'slug'],
  mediaNote: 'Thumbnail, video thumbnail and gallery images are uploaded in the form.',
  fromSource: (s) => ({
    title: s.title,
    slug: s.slug,
    summary: s.summary,
    description: s.description,
    role: s.role ?? null,
    context: s.context,
    organization: s.organization ?? null,
    teamSize: s.teamSize ?? null,
    contributions: [...s.contributions],
    startDate: toDateOnly(s.startDate),
    endDate: s.isCurrent ? null : (toDateOnly(s.endDate) ?? null),
    isCurrent: s.isCurrent,
    techStack: [...s.techStack],
    repoUrl: s.repoUrl ?? null,
    liveUrl: s.liveUrl ?? null,
    demoAccessNote: s.demoAccessNote ?? null,
    videoUrl: s.videoUrl ?? null,
    featured: s.featured,
    status: s.status,
    sortOrder: s.sortOrder,
  }),
};

export const educationImportConfig: PortfolioImportConfig<EducationImportItem, CreateEducationBody> =
  {
    entityLabel: 'education entry',
    pluralLabel: 'education entries',
    schema: EducationImportItemSchema,
    bulkSchema: BulkCreateEducationBodySchema,
    template: {
      institution: 'University of Science',
      degree: 'Bachelor of Computer Science',
      fieldOfStudy: 'Software Engineering',
      startDate: '2016-09-01',
      endDate: '2020-06-30',
      isCurrent: false,
      highlights: ['GPA 3.6/4.0', 'Thesis: distributed caching for web APIs'],
      status: 'DRAFT',
      sortOrder: 0,
    } satisfies EducationImportItem,
    hints: {
      startDate: DATE_HINT,
      endDate: `${DATE_HINT}, or null while isCurrent is true`,
      highlights: 'Max 30 items',
      status: STATUS_HINT,
      sortOrder: SORT_HINT,
    },
    labelKeys: ['degree', 'institution'],
    mediaNote: 'The institution logo is uploaded in the form.',
    fromSource: (s) => ({
      institution: s.institution,
      degree: s.degree,
      fieldOfStudy: s.fieldOfStudy ?? null,
      startDate: toDateOnly(s.startDate),
      endDate: s.isCurrent ? null : (toDateOnly(s.endDate) ?? null),
      isCurrent: s.isCurrent,
      highlights: [...s.highlights],
      status: s.status,
      sortOrder: s.sortOrder,
    }),
  };

export const certificationImportConfig: PortfolioImportConfig<
  CertificationImportItem,
  CreateCertificationBody
> = {
  entityLabel: 'certification',
  pluralLabel: 'certifications',
  schema: CertificationImportItemSchema,
  bulkSchema: BulkCreateCertificationsBodySchema,
  template: {
    name: 'AWS Certified Solutions Architect – Associate',
    issuer: 'Amazon Web Services',
    issueDate: '2024-05-01',
    expiryDate: '2027-05-01',
    credentialId: 'ABC123XYZ',
    credentialUrl: 'https://www.credly.com/badges/your-badge-id',
    status: 'DRAFT',
    sortOrder: 0,
  } satisfies CertificationImportItem,
  hints: {
    issueDate: DATE_HINT,
    expiryDate: `${DATE_HINT}, or null if it never expires`,
    credentialId: 'Text (wrap numbers in quotes), or null',
    status: STATUS_HINT,
    sortOrder: SORT_HINT,
  },
  labelKeys: ['name', 'issuer'],
  mediaNote: 'The certificate image is uploaded in the form.',
  fromSource: (s) => ({
    name: s.name,
    issuer: s.issuer,
    issueDate: toDateOnly(s.issueDate),
    expiryDate: toDateOnly(s.expiryDate) ?? null,
    credentialId: s.credentialId ?? null,
    credentialUrl: s.credentialUrl ?? null,
    status: s.status,
    sortOrder: s.sortOrder,
  }),
};
