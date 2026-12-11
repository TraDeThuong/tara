import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CvContentSchema, type CvContent } from '@tara/contracts';
import type { ProfileSnapshot } from '../analysis/profile-snapshot.port.js';
import {
  assembleCvContent,
  collectCvContentSourceIds,
  formatCvPeriod,
  sanitizeTailoredBullets,
  type LlmTailoredCvDraft,
} from './cv-generator.js';
import { formatCvMarkdown } from './cv-markdown.formatter.js';

const PROFILE_ID = '33333333-3333-4333-8333-333333333333';
const SKILL_VUE = '11111111-1111-4111-8111-111111111111';
const SKILL_NODE = '11111111-1111-4111-8111-222222222222';
const SKILL_FIGMA = '11111111-1111-4111-8111-333333333333';
const EXP_ID = '44444444-4444-4444-8444-444444444444';
const PROJECT_ID = '22222222-2222-4222-8222-222222222222';
const PROJECT_SIDE = '22222222-2222-4222-8222-333333333333';
const EDU_ID = '55555555-5555-4555-8555-555555555555';
const CERT_ID = '66666666-6666-4666-8666-666666666666';
const FAKE_ID = '99999999-9999-4999-8999-999999999999';

function makeSnapshot(): ProfileSnapshot {
  return {
    schemaVersion: '1.0.0',
    profile: {
      id: PROFILE_ID,
      fullName: 'Test Owner',
      nickname: null,
      headline: 'Full-stack developer',
      bioShort: 'Builds Vue and Node.js products.',
      bioLong: '',
      location: 'Ho Chi Minh City',
      openToWork: true,
      contactEmail: 'owner@example.com',
      socialLinks: { linkedin: 'https://linkedin.com/in/owner', github: 'https://github.com/owner' },
      defaultLocale: 'en',
    },
    skills: [
      { id: SKILL_FIGMA, name: 'Figma', category: 'Design', proficiency: 'EXPLORING', featured: false, status: 'PUBLISHED' },
      { id: SKILL_VUE, name: 'Vue', category: 'Frontend', proficiency: 'CORE', featured: true, status: 'PUBLISHED' },
      { id: SKILL_NODE, name: 'Node.js', category: 'Backend', proficiency: 'PROFICIENT', featured: true, status: 'PUBLISHED' },
    ],
    experiences: [
      {
        id: EXP_ID,
        company: 'Acme Corp',
        role: 'Frontend Engineer',
        location: 'Remote',
        workMode: 'REMOTE',
        startDate: '2023-02-01',
        endDate: null,
        isCurrent: true,
        summary: 'Built the customer dashboard in Vue 3.',
        achievements: ['Reduced page load time by 40%', 'Mentored 2 interns'],
        techStack: ['Vue', 'TypeScript'],
        status: 'PUBLISHED',
      },
    ],
    projects: [
      {
        id: PROJECT_ID,
        title: 'TARA Portfolio',
        slug: 'tara',
        summary: 'Portfolio platform built with Nuxt and Express.',
        description: 'Uses PostgreSQL with Prisma.',
        role: 'Solo developer',
        context: 'PERSONAL',
        organization: null,
        teamSize: null,
        contributions: ['Designed the modular monolith API'],
        startDate: null,
        endDate: null,
        isCurrent: false,
        techStack: ['Nuxt', 'Express'],
        repoUrl: 'https://github.com/owner/tara',
        liveUrl: null,
        featured: true,
        status: 'PUBLISHED',
      },
      {
        id: PROJECT_SIDE,
        title: 'Side Game',
        slug: 'side-game',
        summary: 'A small canvas game.',
        description: '',
        role: null,
        context: 'PERSONAL',
        organization: null,
        teamSize: null,
        contributions: [],
        startDate: null,
        endDate: null,
        isCurrent: false,
        techStack: ['Canvas'],
        repoUrl: null,
        liveUrl: null,
        featured: false,
        status: 'PUBLISHED',
      },
    ],
    education: [
      {
        id: EDU_ID,
        institution: 'HCMUT',
        degree: 'B.Eng',
        fieldOfStudy: 'Computer Science',
        startDate: '2018-09-01',
        endDate: '2022-06-30',
        isCurrent: false,
        highlights: ['GPA 3.5/4'],
        status: 'PUBLISHED',
      },
    ],
    certifications: [
      {
        id: CERT_ID,
        name: 'AWS Cloud Practitioner',
        issuer: 'Amazon',
        issueDate: '2024-03-15',
        expiryDate: null,
        credentialId: null,
        credentialUrl: null,
        status: 'PUBLISHED',
      },
    ],
  };
}

function makeDraft(overrides?: Partial<LlmTailoredCvDraft>): LlmTailoredCvDraft {
  return {
    schemaVersion: '1.0.0',
    summary: 'Frontend engineer focused on Vue dashboards.',
    skillIds: [SKILL_NODE, SKILL_VUE],
    experiences: [
      {
        sourceId: EXP_ID,
        include: true,
        tailoredBullets: ['Cut page load time by 40% on the Vue dashboard', 'Mentored 2 interns'],
      },
    ],
    projects: [
      { sourceId: PROJECT_ID, include: true, tailoredBullets: ['Designed a modular monolith API'] },
      { sourceId: PROJECT_SIDE, include: false, tailoredBullets: [] },
    ],
    education: [{ sourceId: EDU_ID, include: true }],
    certifications: [{ sourceId: CERT_ID, include: true }],
    ...overrides,
  };
}

describe('cv-generator assembleCvContent', () => {
  it('copies factual fields verbatim from the snapshot and validates against CvContentSchema', () => {
    const { content } = assembleCvContent(makeSnapshot(), makeDraft());
    assert.equal(CvContentSchema.safeParse(content).success, true);
    assert.equal(content.header.fullName, 'Test Owner');
    assert.equal(content.header.headline, 'Full-stack developer');
    assert.deepEqual(content.header.links, [
      { label: 'GitHub', url: 'https://github.com/owner' },
      { label: 'LinkedIn', url: 'https://linkedin.com/in/owner' },
    ]);
    assert.equal(content.experiences[0]!.company, 'Acme Corp');
    assert.equal(content.experiences[0]!.period, 'Feb 2023 – Present');
    assert.equal(content.projects[0]!.url, 'https://github.com/owner/tara');
    assert.equal(content.certifications[0]!.date, 'Mar 2024');
  });

  it('orders skills by model relevance, keeps snapshot proficiency, and omits unselected skills', () => {
    const { content } = assembleCvContent(makeSnapshot(), makeDraft());
    assert.deepEqual(
      content.skills.map((group) => group.category),
      ['Backend', 'Frontend'],
    );
    assert.equal(content.skills[1]!.items[0]!.proficiency, 'CORE');
    const allSkillIds = content.skills.flatMap((group) => group.items.map((item) => item.sourceId));
    assert.equal(allSkillIds.includes(SKILL_FIGMA), false);
  });

  it('strips fabricated sourceIds from the model draft', () => {
    const { content, warnings } = assembleCvContent(
      makeSnapshot(),
      makeDraft({
        skillIds: [FAKE_ID, SKILL_VUE],
        experiences: [{ sourceId: FAKE_ID, include: true, tailoredBullets: ['Led Google'] }],
      }),
    );
    assert.equal(content.groundedSourceIds.includes(FAKE_ID), false);
    assert.equal(collectCvContentSourceIds(content).has(FAKE_ID), false);
    assert.ok(warnings.some((w) => w.includes('unknown skill')));
    assert.ok(warnings.some((w) => w.includes('unknown experience')));
    // Real experience without a valid draft entry falls back to its own achievements.
    assert.deepEqual(content.experiences[0]!.tailoredBullets, [
      'Reduced page load time by 40%',
      'Mentored 2 interns',
    ]);
  });

  it('drops bullets with fabricated metrics and falls back to all skills when the selection is empty', () => {
    const { content, warnings } = assembleCvContent(
      makeSnapshot(),
      makeDraft({
        skillIds: [],
        experiences: [
          {
            sourceId: EXP_ID,
            include: true,
            tailoredBullets: ['Grew revenue by 300%', 'Built the customer dashboard in Vue 3'],
          },
        ],
      }),
    );
    assert.deepEqual(content.experiences[0]!.tailoredBullets, [
      'Built the customer dashboard in Vue 3',
    ]);
    assert.ok(warnings.some((w) => w.includes('Dropped 1 bullet')));
    assert.equal(content.skills.flatMap((g) => g.items).length, 3);
  });

  it('respects inclusion flags and defaults missing project entries to featured', () => {
    const { content } = assembleCvContent(makeSnapshot(), makeDraft({ projects: [] }));
    assert.equal(content.projects.find((p) => p.sourceId === PROJECT_ID)!.included, true);
    assert.equal(content.projects.find((p) => p.sourceId === PROJECT_SIDE)!.included, false);
  });

  it('requires a profile', () => {
    const snapshot = makeSnapshot();
    snapshot.profile = null;
    assert.throws(() => assembleCvContent(snapshot, makeDraft()), /Profile/);
  });
});

describe('cv-generator helpers', () => {
  it('sanitizes bullet markers, duplicates, and length', () => {
    const result = sanitizeTailoredBullets(['- Shipped Vue', '• shipped vue', '  ', '1. Wrote tests'], '');
    assert.deepEqual(result.bullets, ['Shipped Vue', 'Wrote tests']);
  });

  it('formats periods deterministically', () => {
    assert.equal(formatCvPeriod('2018-09-01', '2022-06-30', false), 'Sep 2018 – Jun 2022');
    assert.equal(formatCvPeriod(null, null, false), '—');
    assert.equal(formatCvPeriod(null, null, true), 'Present');
  });
});

describe('cv-markdown.formatter', () => {
  function sampleContent(): CvContent {
    return assembleCvContent(makeSnapshot(), makeDraft()).content;
  }

  it('renders only included sections and items', () => {
    const markdown = formatCvMarkdown(sampleContent());
    assert.ok(markdown.startsWith('# Test Owner\n\n**Full-stack developer**'));
    assert.ok(markdown.includes('## Experience\n\n### Frontend Engineer — Acme Corp'));
    assert.ok(markdown.includes('- **Backend:** Node.js'));
    assert.ok(markdown.includes('### TARA Portfolio — Solo developer'));
    assert.equal(markdown.includes('Side Game'), false);
    assert.equal(markdown.includes('## Languages'), false);
  });

  it('is deterministic and keeps user text on one line', () => {
    const content = sampleContent();
    content.summary = 'Line one\n\n## injected heading';
    content.languages = [{ name: 'English', level: 'IELTS 7.0' }];
    const first = formatCvMarkdown(content);
    assert.equal(first, formatCvMarkdown(structuredClone(content)));
    assert.ok(first.includes('## Summary\n\nLine one ## injected heading\n'));
    assert.ok(first.includes('## Languages\n\n- English — IELTS 7.0'));
    assert.ok(first.endsWith('\n'));
  });
});
