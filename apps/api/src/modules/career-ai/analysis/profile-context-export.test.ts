import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CAREER_AI_SCHEMA_VERSION,
  CvEditableYamlPatchSchema,
  ProfileContextQuerySchema,
  type ProfileAiDigestContent,
} from '@tara/contracts';
import { formatExternalProfileMarkdown } from './profile-prompt-formatter.js';
import type { ProfileSnapshot } from './profile-snapshot.port.js';

const PROFILE_ID = '11111111-1111-4111-8111-111111111111';
const SKILL_ID = '22222222-2222-4222-8222-222222222222';
const EXP_ID = '33333333-3333-4333-8333-333333333333';
const PROJ_ID = '44444444-4444-4444-8444-444444444444';
const EDU_ID = '55555555-5555-4555-8555-555555555555';
const CERT_ID = '66666666-6666-4666-8666-666666666666';

const ALL_UUIDS = [PROFILE_ID, SKILL_ID, EXP_ID, PROJ_ID, EDU_ID, CERT_ID];

function buildSampleSnapshot(): ProfileSnapshot {
  return {
    schemaVersion: CAREER_AI_SCHEMA_VERSION,
    profile: {
      id: PROFILE_ID,
      fullName: 'Nguyen Van A',
      nickname: 'DevA',
      headline: 'Full-stack Engineer',
      bioShort: 'Full-stack engineer building TypeScript and Vue platforms.',
      bioLong:
        'Full untruncated bioLong story covering distributed systems, PostgreSQL indexing, and AI engineering workflows in production.',
      location: 'Ho Chi Minh City, Vietnam',
      openToWork: true,
      contactEmail: 'secret-owner@example.com',
      socialLinks: {
        github: 'https://github.com/example-owner',
        linkedin: 'https://linkedin.com/in/example-owner',
      },
      defaultLocale: 'en',
    },
    skills: [
      {
        id: SKILL_ID,
        name: 'TypeScript',
        category: 'Languages',
        proficiency: 'CORE',
        featured: true,
        status: 'PUBLISHED',
      },
    ],
    experiences: [
      {
        id: EXP_ID,
        company: 'Acme Tech',
        role: 'Backend Engineer',
        location: 'HCMC',
        workMode: 'HYBRID',
        startDate: '2024-01-01',
        endDate: null,
        isCurrent: true,
        summary: 'Built high-throughput Express and PostgreSQL APIs.',
        achievements: ['Cut P95 query latency by 40%'],
        techStack: ['Node.js', 'PostgreSQL'],
        status: 'PUBLISHED',
      },
    ],
    projects: [
      {
        id: PROJ_ID,
        title: 'TARA Platform',
        slug: 'tara-platform',
        summary: 'Portfolio & AI Career Assistant.',
        description:
          'Long case study description with architecture details, Nginx reverse proxy, and BullMQ queues.',
        role: 'Sole Author',
        context: 'PERSONAL',
        organization: null,
        teamSize: 1,
        contributions: ['Designed modular monolith architecture'],
        startDate: '2026-01-01',
        endDate: null,
        isCurrent: true,
        techStack: ['Nuxt 4', 'Express 5', 'PostgreSQL'],
        repoUrl: 'https://github.com/example-owner/tara',
        liveUrl: 'https://tara.example.com',
        featured: true,
        status: 'PUBLISHED',
      },
    ],
    education: [
      {
        id: EDU_ID,
        institution: 'HCMC University of Technology',
        degree: 'B.Eng.',
        fieldOfStudy: 'Computer Science',
        startDate: '2020-09-01',
        endDate: '2024-06-01',
        isCurrent: false,
        highlights: ['GPA 3.6/4.0'],
        status: 'PUBLISHED',
      },
    ],
    certifications: [
      {
        id: CERT_ID,
        name: 'AWS Solutions Architect',
        issuer: 'Amazon Web Services',
        issueDate: '2024-03-01',
        expiryDate: '2025-01-01',
        credentialId: 'CRED-SECRET-999',
        credentialUrl: 'https://aws.amazon.com/verify/CRED-SECRET-999',
        status: 'DRAFT',
      },
    ],
  };
}

function buildSampleDigest(): ProfileAiDigestContent {
  return {
    schemaVersion: CAREER_AI_SCHEMA_VERSION,
    bioFacts: ['Full-stack TypeScript engineer specializing in Nuxt 4 and Express 5.'],
    projectDigests: [
      {
        sourceId: PROJ_ID,
        keyFacts: ['Architected modular monolith with PostgreSQL & BullMQ.'],
      },
    ],
    coreDomains: ['Full-stack Web', 'AI Engineering'],
  };
}

describe('External profile context export (DEC-063)', () => {
  it('formats digest mode using AI digest facts and never leaks internal UUIDs', () => {
    const md = formatExternalProfileMarkdown(buildSampleSnapshot(), buildSampleDigest(), {
      mode: 'digest',
      redactPii: false,
      now: new Date('2026-12-14T00:00:00Z'),
    });

    assert.match(md, /## Candidate Profile/);
    assert.match(md, /Core Domains: Full-stack Web, AI Engineering/);
    assert.match(md, /Full-stack TypeScript engineer specializing in Nuxt 4 and Express 5\./);
    assert.match(md, /Architected modular monolith with PostgreSQL & BullMQ\./);
    assert.match(md, /EXPERIENCE TOTAL \(deterministic/);
    assert.match(md, /\[DRAFT\]/);
    assert.match(md, /EXPIRED/);
    assert.match(md, /secret-owner@example\.com/);

    for (const uuid of ALL_UUIDS) {
      assert.equal(md.includes(uuid), false, `Output must not contain UUID ${uuid}`);
    }
  });

  it('formats full mode with untruncated bioLong & project description and redacts PII when requested', () => {
    const md = formatExternalProfileMarkdown(buildSampleSnapshot(), buildSampleDigest(), {
      mode: 'full',
      redactPii: true,
      now: new Date('2026-12-14T00:00:00Z'),
    });

    assert.match(md, /Full untruncated bioLong story/);
    assert.match(md, /Long case study description with architecture details/);
    assert.equal(md.includes('secret-owner@example.com'), false);
    assert.equal(md.includes('https://github.com/example-owner'), false);
    assert.equal(md.includes('https://linkedin.com/in/example-owner'), false);
    assert.equal(md.includes('https://tara.example.com'), false);
    assert.equal(md.includes('CRED-SECRET-999'), false);

    for (const uuid of ALL_UUIDS) {
      assert.equal(md.includes(uuid), false, `Output must not contain UUID ${uuid}`);
    }
  });

  it('returns helpful placeholder when snapshot is completely empty', () => {
    const emptySnapshot: ProfileSnapshot = {
      schemaVersion: CAREER_AI_SCHEMA_VERSION,
      profile: null,
      skills: [],
      experiences: [],
      projects: [],
      education: [],
      certifications: [],
    };
    const md = formatExternalProfileMarkdown(emptySnapshot, null, { mode: 'full' });
    assert.equal(md, 'No portfolio profile data recorded yet.');
  });

  it('parses ProfileContextQuerySchema booleans safely without coercing "false" to true', () => {
    assert.deepEqual(ProfileContextQuerySchema.parse({}), { redactPii: false });
    assert.deepEqual(ProfileContextQuerySchema.parse({ redactPii: '' }), { redactPii: false });
    assert.deepEqual(ProfileContextQuerySchema.parse({ redactPii: 'false' }), {
      redactPii: false,
    });
    assert.deepEqual(ProfileContextQuerySchema.parse({ redactPii: '0' }), { redactPii: false });
    assert.deepEqual(ProfileContextQuerySchema.parse({ redactPii: 'true' }), { redactPii: true });
    assert.deepEqual(ProfileContextQuerySchema.parse({ redactPii: '1' }), { redactPii: true });
    assert.equal(ProfileContextQuerySchema.safeParse({ redactPii: 'yes' }).success, false);
  });

  it('enforces Fact-Firewall strictness on CvEditableYamlPatchSchema', () => {
    const valid = CvEditableYamlPatchSchema.safeParse({
      headline: 'Backend & AI Engineer',
      summary: 'Engineered scalable Node.js platforms.',
      experiences: [
        {
          key: 'exp-1',
          label: 'Backend Engineer @ Acme Tech',
          included: true,
          tailoredBullets: ['Reduced latency by 40%'],
        },
      ],
    });
    assert.equal(valid.success, true);

    const invalidRoot = CvEditableYamlPatchSchema.safeParse({
      email: 'hacker@evil.com',
    });
    assert.equal(invalidRoot.success, false);

    const invalidExpField = CvEditableYamlPatchSchema.safeParse({
      experiences: [
        {
          key: 'exp-1',
          company: 'Fabricated Corp',
        },
      ],
    });
    assert.equal(invalidExpField.success, false);
  });
});
