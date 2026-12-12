import { execSync } from 'node:child_process';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { PrismaClient } from '../apps/api/src/generated/prisma/client.js';
import { hashPassword } from '../apps/api/src/modules/auth/password.js';
import { E2E_DATABASE_URL, E2E_OWNER } from './helpers/constants.js';

async function ensureDatabaseExists(databaseUrl: string): Promise<void> {
  const url = new URL(databaseUrl);
  const targetDb = url.pathname.replace(/^\//, '');
  if (!targetDb || !/^[a-zA-Z0-9_]+$/.test(targetDb)) {
    throw new Error(`Unsafe or invalid E2E database name: "${targetDb}"`);
  }
  if (targetDb === 'tara_dev') {
    throw new Error('Refusing to run E2E globalSetup against tara_dev. Use a dedicated E2E database.');
  }

  const adminUrl = new URL(databaseUrl);
  adminUrl.pathname = '/postgres';
  adminUrl.search = '';

  const client = new pg.Client({ connectionString: adminUrl.toString() });
  await client.connect();
  try {
    const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [targetDb]);
    if (existing.rowCount === 0) {
      await client.query(`CREATE DATABASE "${targetDb}"`);
    }
  } finally {
    await client.end();
  }
}

export default async function globalSetup(): Promise<void> {
  await ensureDatabaseExists(E2E_DATABASE_URL);

  execSync('pnpm --filter api exec prisma migrate deploy', {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: E2E_DATABASE_URL },
    stdio: 'inherit',
  });

  const adapter = new PrismaPg({ connectionString: E2E_DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  try {
    await prisma.$executeRawUnsafe('TRUNCATE TABLE "User" CASCADE');

    const owner = await prisma.user.create({
      data: {
        email: E2E_OWNER.email,
        passwordHash: await hashPassword(E2E_OWNER.password),
        name: E2E_OWNER.name,
        role: 'OWNER',
      },
    });

    await prisma.profile.create({
      data: {
        ownerId: owner.id,
        fullName: 'TARA E2E Owner',
        nickname: 'TaraE2E',
        headline: 'Full-stack TypeScript Engineer',
        bioShort: 'Building reliable TypeScript, Vue, Nuxt, and PostgreSQL web platforms.',
        bioLong: 'Full-stack developer focused on modular architecture, clean contracts, and automated quality gates.',
        location: 'Ho Chi Minh City',
        openToWork: true,
        contactEmail: E2E_OWNER.email,
        socialLinks: { github: 'https://github.com/tara-e2e' },
        defaultLocale: 'en',
      },
    });

    await prisma.skill.createMany({
      data: [
        {
          ownerId: owner.id,
          name: 'Vue',
          category: 'Frontend',
          proficiency: 'CORE',
          status: 'PUBLISHED',
          featured: true,
          sortOrder: 1,
        },
        {
          ownerId: owner.id,
          name: 'TypeScript',
          category: 'Languages',
          proficiency: 'CORE',
          status: 'PUBLISHED',
          featured: true,
          sortOrder: 2,
        },
        {
          ownerId: owner.id,
          name: 'PostgreSQL',
          category: 'Databases',
          proficiency: 'PROFICIENT',
          status: 'PUBLISHED',
          featured: false,
          sortOrder: 3,
        },
        {
          ownerId: owner.id,
          name: 'HiddenDraftSkill',
          category: 'Backend',
          proficiency: 'EXPLORING',
          status: 'DRAFT',
          featured: false,
          sortOrder: 4,
        },
      ],
    });

    await prisma.workExperience.create({
      data: {
        ownerId: owner.id,
        company: 'E2E Tech Labs',
        role: 'Software Engineer',
        location: 'Ho Chi Minh City',
        workMode: 'HYBRID',
        startDate: new Date('2024-01-01T00:00:00.000Z'),
        endDate: new Date('2025-06-01T00:00:00.000Z'),
        isCurrent: false,
        summary: 'Delivered full-stack TypeScript web features.',
        achievements: ['Reduced API P95 latency by 35% through SQL index tuning'],
        techStack: ['Vue', 'TypeScript', 'PostgreSQL'],
        status: 'PUBLISHED',
        sortOrder: 1,
      },
    });

    await prisma.project.createMany({
      data: [
        {
          ownerId: owner.id,
          title: 'E2E TARA Platform',
          slug: 'e2e-tara-platform',
          summary: 'Evidence-driven portfolio and career platform.',
          description: 'Built with Nuxt 4, Express 5, Prisma, and PostgreSQL.',
          role: 'Lead Developer',
          context: 'PERSONAL',
          teamSize: 1,
          contributions: ['Implemented typed API contracts and PostgreSQL schema'],
          techStack: ['Vue', 'TypeScript', 'PostgreSQL'],
          repoUrl: 'https://github.com/tara-e2e/tara',
          liveUrl: 'https://tara-e2e.example.test',
          featured: true,
          status: 'PUBLISHED',
          sortOrder: 1,
        },
        {
          ownerId: owner.id,
          title: 'E2E Secret Draft Project',
          slug: 'e2e-draft-project',
          summary: 'Unpublished draft project.',
          description: 'Should never appear publicly.',
          contributions: [],
          techStack: ['HiddenDraftSkill'],
          featured: false,
          status: 'DRAFT',
          sortOrder: 2,
        },
      ],
    });

    await prisma.education.create({
      data: {
        ownerId: owner.id,
        institution: 'E2E University of Technology',
        degree: 'B.Sc.',
        fieldOfStudy: 'Computer Science',
        startDate: new Date('2020-09-01T00:00:00.000Z'),
        endDate: new Date('2024-06-01T00:00:00.000Z'),
        isCurrent: false,
        highlights: ['Graduated with Honors'],
        status: 'PUBLISHED',
        sortOrder: 1,
      },
    });

    await prisma.certification.create({
      data: {
        ownerId: owner.id,
        name: 'PostgreSQL Associate',
        issuer: 'DB Institute',
        issueDate: new Date('2024-05-01T00:00:00.000Z'),
        credentialUrl: 'https://certs.example.test/pg',
        status: 'PUBLISHED',
        sortOrder: 1,
      },
    });

    await prisma.journalProfile.create({
      data: {
        ownerId: owner.id,
        headline: 'Engineering Notes & Horizon',
        subheadline: 'Documenting architecture decisions.',
        storyMarkdown: 'Writing about practical TypeScript systems and clean backend boundaries.',
        futureMarkdown: 'Scaling toward resilient background workers and observability.',
        valuesJson: [
          {
            code: '01',
            title: 'Clarity',
            description: 'Prefer simple typed contracts over clever abstractions.',
          },
        ],
        horizonsJson: [
          {
            phase: 'Now',
            title: 'Security & Testing',
            summary: 'Hardening V1 with automated unit, integration, and E2E gates.',
            focusAreas: ['OWASP Security', 'Playwright E2E'],
          },
          {
            phase: 'Next',
            title: 'Production Launch',
            summary: 'Deploying Dockerized monolith behind Nginx with observability.',
            focusAreas: ['Docker', 'Observability'],
          },
        ],
        isPublished: true,
      },
    });

    await prisma.journalPost.createMany({
      data: [
        {
          ownerId: owner.id,
          title: 'E2E Architecture Notes',
          slug: 'e2e-architecture-notes',
          excerpt: 'How typed contracts keep frontend and backend aligned.',
          content: 'Shared Zod contracts catch breaking API changes during typecheck.',
          category: 'Architecture',
          readingTimeMinutes: 2,
          featured: true,
          status: 'PUBLISHED',
          publishedAt: new Date('2026-01-15T00:00:00.000Z'),
        },
        {
          ownerId: owner.id,
          title: 'E2E Draft Post',
          slug: 'e2e-draft-post',
          excerpt: 'Draft excerpt.',
          content: 'Draft content should return 404 publicly.',
          category: 'Drafts',
          readingTimeMinutes: 1,
          featured: false,
          status: 'DRAFT',
          publishedAt: null,
        },
      ],
    });
  } finally {
    await prisma.$disconnect();
  }
}

void globalSetup().catch((err) => {
  console.error('E2E setup failed:', err);
  process.exit(1);
});
