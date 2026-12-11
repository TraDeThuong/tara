import type { ProfileSnapshot } from '../../modules/career-ai/analysis/profile-snapshot.port.js';

/**
 * Fixed, fictional "golden" owner profile used by the Career AI evaluation harness
 * (`docs/test-strategy.md` §2). Deliberately independent from real owner data so
 * benchmark results are reproducible and comparable across providers and prompt versions.
 *
 * Persona: junior full-stack developer (Vue/Nuxt + Node/Express + PostgreSQL),
 * ~1.5 years of professional experience, no Kubernetes/Go/C++/BA background.
 */
const id = (n: number) => `0000${String(n).padStart(4, '0')}-e7a1-4000-8000-${String(n).padStart(12, '0')}`;

export const GOLDEN_IDS = {
  profile: id(1),
  experience: id(100),
  projectShop: id(200),
  projectChat: id(201),
  projectCli: id(202),
  education: id(300),
  certAws: id(400),
} as const;

const skill = (
  n: number,
  name: string,
  category: string,
  proficiency: 'CORE' | 'PROFICIENT' | 'EXPLORING',
  featured = false,
) => ({ id: id(10 + n), name, category, proficiency, featured, status: 'PUBLISHED' as const });

export const GOLDEN_PROFILE: ProfileSnapshot = {
  schemaVersion: '1.0.0',
  profile: {
    id: GOLDEN_IDS.profile,
    fullName: 'Linh Tran',
    nickname: null,
    headline: 'Junior Full-Stack Developer (Vue / Node.js)',
    bioShort:
      'Full-stack developer building Vue/Nuxt front-ends and Node.js/Express APIs backed by PostgreSQL.',
    bioLong:
      'I enjoy shipping end-to-end features: from database schema and REST APIs to accessible, responsive UIs. Comfortable with TypeScript, Git workflows, code review, and writing tests. Communicates in English daily with a distributed team.',
    location: 'Ho Chi Minh City, Vietnam',
    openToWork: true,
    contactEmail: 'linh.tran@example.test',
    socialLinks: { github: 'https://github.com/example-linh' },
    defaultLocale: 'en',
  },
  skills: [
    skill(1, 'TypeScript', 'Languages', 'CORE', true),
    skill(2, 'JavaScript', 'Languages', 'CORE'),
    skill(3, 'Vue', 'Frontend', 'CORE', true),
    skill(4, 'Nuxt', 'Frontend', 'PROFICIENT', true),
    skill(5, 'Tailwind CSS', 'Frontend', 'PROFICIENT'),
    skill(6, 'React', 'Frontend', 'EXPLORING'),
    skill(7, 'Node.js', 'Backend', 'CORE', true),
    skill(8, 'Express', 'Backend', 'PROFICIENT'),
    skill(9, 'REST API Design', 'Backend', 'PROFICIENT'),
    skill(10, 'PostgreSQL', 'Database', 'PROFICIENT', true),
    skill(11, 'Prisma', 'Database', 'PROFICIENT'),
    skill(12, 'Redis', 'Database', 'EXPLORING'),
    skill(13, 'Docker', 'DevOps', 'PROFICIENT'),
    skill(14, 'GitHub Actions', 'DevOps', 'EXPLORING'),
    skill(15, 'AWS', 'Cloud', 'EXPLORING'),
    skill(16, 'Git', 'Tools', 'CORE'),
    skill(17, 'Vitest', 'Testing', 'PROFICIENT'),
    skill(18, 'Python', 'Languages', 'EXPLORING'),
  ],
  experiences: [
    {
      id: GOLDEN_IDS.experience,
      company: 'Nimbus Software',
      role: 'Junior Full-Stack Developer',
      location: 'Ho Chi Minh City',
      workMode: 'HYBRID',
      startDate: '2025-05-01',
      endDate: null,
      isCurrent: true,
      summary:
        'Build and maintain an internal logistics dashboard (Vue 3 + Nuxt) and its Node.js/Express REST API on PostgreSQL for a team of 6 engineers.',
      achievements: [
        'Reduced dashboard initial load time by 35% by code-splitting routes and caching API responses',
        'Designed 12 REST endpoints with input validation and pagination',
        'Added Vitest unit tests raising coverage of the billing module to 70%',
        'Participate in code reviews and weekly sprint planning in English with a Singapore-based team',
      ],
      techStack: ['Vue', 'Nuxt', 'TypeScript', 'Node.js', 'Express', 'PostgreSQL', 'Docker'],
      status: 'PUBLISHED',
    },
  ],
  projects: [
    {
      id: GOLDEN_IDS.projectShop,
      title: 'Mini Shop',
      slug: 'mini-shop',
      summary: 'E-commerce demo with product catalog, cart, and Stripe test-mode checkout.',
      description:
        'Nuxt storefront with server-side rendering, Express API, PostgreSQL via Prisma, JWT auth, and a GitHub Actions pipeline that runs tests and builds a Docker image.',
      role: 'Solo developer',
      context: 'PERSONAL',
      organization: null,
      teamSize: 1,
      contributions: [
        'Modeled products, orders, and payments in PostgreSQL with Prisma migrations',
        'Implemented SSR product pages and cart state in Nuxt',
        'Set up CI with GitHub Actions and Docker',
      ],
      startDate: '2024-09-01',
      endDate: '2024-12-01',
      isCurrent: false,
      techStack: ['Nuxt', 'Express', 'PostgreSQL', 'Prisma', 'Docker', 'GitHub Actions'],
      repoUrl: 'https://github.com/example-linh/mini-shop',
      liveUrl: null,
      featured: true,
      status: 'PUBLISHED',
    },
    {
      id: GOLDEN_IDS.projectChat,
      title: 'Team Chat',
      slug: 'team-chat',
      summary: 'Real-time chat app built for a university course project.',
      description:
        'Vue front-end with WebSocket messaging through a Node.js server; Redis pub/sub experiment for multi-instance fan-out.',
      role: 'Frontend lead',
      context: 'ACADEMIC',
      organization: 'University of Science',
      teamSize: 4,
      contributions: ['Built the Vue chat UI and message list virtualization', 'Wrote the WebSocket client'],
      startDate: '2023-09-01',
      endDate: '2024-01-01',
      isCurrent: false,
      techStack: ['Vue', 'Node.js', 'WebSocket', 'Redis'],
      repoUrl: null,
      liveUrl: null,
      featured: false,
      status: 'PUBLISHED',
    },
    {
      id: GOLDEN_IDS.projectCli,
      title: 'CSV Cleaner CLI',
      slug: 'csv-cleaner',
      summary: 'Small Python command-line tool to clean and deduplicate CSV exports.',
      description: 'Python script using pandas to normalize columns and remove duplicate rows.',
      role: null,
      context: 'PERSONAL',
      organization: null,
      teamSize: 1,
      contributions: [],
      startDate: null,
      endDate: null,
      isCurrent: false,
      techStack: ['Python', 'pandas'],
      repoUrl: null,
      liveUrl: null,
      featured: false,
      status: 'PUBLISHED',
    },
  ],
  education: [
    {
      id: GOLDEN_IDS.education,
      institution: 'University of Science, VNU-HCM',
      degree: 'Bachelor of Science',
      fieldOfStudy: 'Computer Science',
      startDate: '2020-09-01',
      endDate: '2024-06-30',
      isCurrent: false,
      highlights: ['Coursework: Data Structures, Databases, Computer Networks, Software Engineering'],
      status: 'PUBLISHED',
    },
  ],
  certifications: [
    {
      id: GOLDEN_IDS.certAws,
      name: 'AWS Certified Cloud Practitioner',
      issuer: 'Amazon Web Services',
      issueDate: '2025-02-10',
      expiryDate: '2028-02-10',
      credentialId: null,
      credentialUrl: null,
      status: 'PUBLISHED',
    },
  ],
};
