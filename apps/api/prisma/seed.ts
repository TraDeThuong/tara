import 'dotenv/config';
import { ContentStatus, SkillProficiency, UserRole } from '../src/generated/prisma/client.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { disconnectPrisma, prisma } from '../src/shared/db/prisma.js';

function getSeedOwnerConfig(): { email: string; password: string; name: string } {
  const email = process.env.SEED_OWNER_EMAIL?.trim();
  const password = process.env.SEED_OWNER_PASSWORD;
  const name = process.env.SEED_OWNER_NAME?.trim() || 'TARA Owner';

  if (!email || !password) {
    throw new Error(
      'SEED_OWNER_EMAIL and SEED_OWNER_PASSWORD must be set in environment before running seed.',
    );
  }

  return { email, password, name };
}

async function main(): Promise<void> {
  const { email, password, name } = getSeedOwnerConfig();
  const passwordHash = await hashPassword(password);

  await prisma.$transaction(async (tx) => {
    const owner = await tx.user.upsert({
      where: { email },
      update: {
        name,
        role: UserRole.OWNER,
        isActive: true,
      },
      create: {
        email,
        passwordHash,
        name,
        role: UserRole.OWNER,
        isActive: true,
      },
    });

    await tx.profile.upsert({
      where: { ownerId: owner.id },
      update: {},
      create: {
        ownerId: owner.id,
        fullName: name,
        nickname: 'Tara',
        headline: 'Full-Stack Software Engineer & AI Builder',
        bioShort:
          'Building production web applications with TypeScript, PostgreSQL, and pragmatic AI workflows.',
        bioLong:
          'Software engineer focused on clean system architecture, full-stack TypeScript products, and practical LLM integrations.',
        location: 'Ho Chi Minh City, Vietnam',
        openToWork: true,
        contactEmail: email,
        socialLinks: {
          github: 'https://github.com/example',
          linkedin: 'https://www.linkedin.com/in/example',
        },
        defaultLocale: 'en',
      },
    });

    const skills: Array<{
      name: string;
      category: string;
      proficiency: SkillProficiency;
      status: ContentStatus;
      sortOrder: number;
    }> = [
      {
        name: 'TypeScript',
        category: 'Languages & Frameworks',
        proficiency: SkillProficiency.CORE,
        status: ContentStatus.PUBLISHED,
        sortOrder: 1,
      },
      {
        name: 'PostgreSQL',
        category: 'Databases',
        proficiency: SkillProficiency.PROFICIENT,
        status: ContentStatus.PUBLISHED,
        sortOrder: 2,
      },
      {
        name: 'Nuxt 4 / Vue 3',
        category: 'Frontend',
        proficiency: SkillProficiency.EXPLORING,
        status: ContentStatus.PUBLISHED,
        sortOrder: 3,
      },
      {
        name: 'Docker',
        category: 'Infrastructure',
        proficiency: SkillProficiency.EXPLORING,
        status: ContentStatus.DRAFT,
        sortOrder: 4,
      },
    ];

    for (const skill of skills) {
      await tx.skill.upsert({
        where: {
          ownerId_name: {
            ownerId: owner.id,
            name: skill.name,
          },
        },
        update: {},
        create: {
          ownerId: owner.id,
          ...skill,
        },
      });
    }

    const workExperiences = [
      {
        company: 'Acme Tech Labs',
        role: 'Full-Stack Software Engineer',
        location: 'Ho Chi Minh City',
        workMode: 'Hybrid',
        startDate: new Date('2024-03-01T00:00:00.000Z'),
        endDate: null,
        isCurrent: true,
        summary:
          'Developed modular TypeScript backend APIs and modern frontend dashboards backed by PostgreSQL.',
        achievements: [
          'Designed REST API contracts with Zod validation and structured error handling.',
          'Improved database query latency through composite indexing and pagination.',
        ],
        techStack: ['TypeScript', 'Node.js', 'Express', 'PostgreSQL', 'React'],
        status: ContentStatus.PUBLISHED,
        sortOrder: 1,
      },
      {
        company: 'Beta Digital Studio',
        role: 'Junior Web Developer (Draft Example)',
        location: 'Remote',
        workMode: 'Remote',
        startDate: new Date('2023-01-01T00:00:00.000Z'),
        endDate: new Date('2024-02-01T00:00:00.000Z'),
        isCurrent: false,
        summary: 'Draft work experience entry used to verify DRAFT filtering in Stage 3.',
        achievements: ['Built internal admin forms and reusable UI components.'],
        techStack: ['JavaScript', 'Next.js', 'Tailwind CSS'],
        status: ContentStatus.DRAFT,
        sortOrder: 2,
      },
    ];

    for (const exp of workExperiences) {
      const existing = await tx.workExperience.findFirst({
        where: {
          ownerId: owner.id,
          company: exp.company,
          role: exp.role,
        },
        select: { id: true },
      });

      if (!existing) {
        await tx.workExperience.create({
          data: {
            ownerId: owner.id,
            ...exp,
          },
        });
      }
    }

    const projects = [
      {
        title: 'TARA — Personal Portfolio & AI Career Platform',
        slug: 'tara-portfolio-ai-platform',
        summary:
          'Full-stack personal portfolio, Admin CMS, and evidence-mapped AI Job Description analyzer.',
        description:
          'Modular Monolith built with Express 5, TypeScript, Prisma, PostgreSQL, and Nuxt 4 with strict grounding and ATS-ready CV tailoring.',
        role: 'Creator & Full-Stack Engineer',
        techStack: ['Nuxt 4', 'Vue 3', 'Express 5', 'TypeScript', 'PostgreSQL', 'Prisma'],
        repoUrl: 'https://github.com/example/tara',
        liveUrl: null,
        videoUrl: null,
        featured: true,
        status: ContentStatus.PUBLISHED,
        sortOrder: 1,
      },
      {
        title: 'Internal AI Benchmark Harness (Draft Example)',
        slug: 'internal-ai-benchmark-harness-draft',
        summary: 'Draft project entry kept hidden from public portfolio endpoints.',
        description:
          'Placeholder draft project used to test public vs. admin visibility boundaries.',
        role: 'Author',
        techStack: ['TypeScript', 'Zod'],
        repoUrl: null,
        liveUrl: null,
        videoUrl: null,
        featured: false,
        status: ContentStatus.DRAFT,
        sortOrder: 2,
      },
    ];

    for (const project of projects) {
      await tx.project.upsert({
        where: {
          ownerId_slug: {
            ownerId: owner.id,
            slug: project.slug,
          },
        },
        update: {},
        create: {
          ownerId: owner.id,
          ...project,
        },
      });
    }

    const existingEducation = await tx.education.findFirst({
      where: {
        ownerId: owner.id,
        institution: 'University of Technology',
        degree: 'B.S. in Computer Science',
      },
      select: { id: true },
    });

    if (!existingEducation) {
      await tx.education.create({
        data: {
          ownerId: owner.id,
          institution: 'University of Technology',
          degree: 'B.S. in Computer Science',
          fieldOfStudy: 'Software Engineering',
          startDate: new Date('2019-09-01T00:00:00.000Z'),
          endDate: new Date('2023-06-30T00:00:00.000Z'),
          isCurrent: false,
          highlights: ['Database Systems', 'Distributed Systems', 'Software Architecture'],
          status: ContentStatus.PUBLISHED,
          sortOrder: 1,
        },
      });
    }

    const existingCert = await tx.certification.findFirst({
      where: {
        ownerId: owner.id,
        name: 'PostgreSQL & Backend Architecture Fundamentals',
        issuer: 'TARA Engineering Track',
      },
      select: { id: true },
    });

    if (!existingCert) {
      await tx.certification.create({
        data: {
          ownerId: owner.id,
          name: 'PostgreSQL & Backend Architecture Fundamentals',
          issuer: 'TARA Engineering Track',
          issueDate: new Date('2025-01-15T00:00:00.000Z'),
          expiryDate: null,
          credentialId: 'TARA-CERT-001',
          credentialUrl: null,
          status: ContentStatus.PUBLISHED,
          sortOrder: 1,
        },
      });
    }
  });

  console.log('Seed completed successfully.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrisma();
  });
