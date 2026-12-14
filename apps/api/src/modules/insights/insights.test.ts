/**
 * Unit tests for Portfolio Insights deterministic analyzer & Scoring Engine 2.0
 * grounding/capping synthesis. DB-free and LLM-free.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import {
  INSIGHTS_PILLAR_WEIGHTS,
  INSIGHTS_SCHEMA_VERSION,
  INSIGHTS_SCORING_ENGINE_VERSION,
  InsightsPillarValues,
  LlmPortfolioAssessmentDraftSchema,
  type LlmPortfolioAssessmentDraft,
} from '@tara/contracts';
import { toStrictJsonSchema } from '../career-ai/llm/llm-utils.js';
import {
  computeDeterministicInsights,
  computeMergedExperienceMonths,
  isInternshipRole,
  isQuantifiedAchievement,
  normalizeTechToken,
} from './deterministic-analyzer.js';
import {
  buildGroundedInsightsReport,
  resolveSeniorityCeiling,
} from './insights.service.js';
import {
  buildPublishedEvidenceMetadata,
  formatPublishedInsightsPrompt,
  type PublishedPortfolioSnapshot,
} from './published-snapshot.port.js';

function createBaseSnapshot(
  overrides?: Partial<PublishedPortfolioSnapshot>,
): PublishedPortfolioSnapshot {
  return {
    schemaVersion: INSIGHTS_SCHEMA_VERSION,
    profile: {
      id: randomUUID(),
      fullName: 'Test Owner',
      nickname: null,
      headline: 'Full-stack Developer',
      bioShort: 'Building TypeScript & Vue applications.',
      bioLong:
        'Detailed engineering background across web and API systems with production deployments, automated testing, and structured architecture practices.',
      location: 'HCMC, Vietnam',
      openToWork: true,
      contactEmail: 'owner@example.test',
      hasAvatar: true,
      socialLinksCount: 3,
      defaultLocale: 'en',
    },
    skills: [],
    experiences: [],
    projects: [],
    education: [],
    certifications: [],
    journalProfile: null,
    journalPosts: [],
    ...overrides,
  };
}

function createDraft(
  overrides?: Partial<LlmPortfolioAssessmentDraft>,
): LlmPortfolioAssessmentDraft {
  return {
    schemaVersion: INSIGHTS_SCHEMA_VERSION,
    recruiterPositioning: {
      inferredRole: 'Backend Developer',
      perceivedSeniority: 'Junior',
      confidence: 'MEDIUM',
      coreDomains: ['Backend', 'Backend'],
      recruiterSummary30s: 'Solid junior backend foundation.',
      brandConsistencyScore: 80,
      brandConsistencyVerdict: 'Consistent.',
    },
    pillarAssessments: InsightsPillarValues.map((pillar) => ({
      pillar,
      score: 85,
      headline: `${pillar} headline`,
      summary: `${pillar} summary`,
      evidenceIds: [],
    })),
    strengths: [{ title: 'Focus', detail: 'Detail', evidenceIds: [] }],
    weaknessesAndGaps: [
      { title: 'Proof', severity: 'HIGH', detail: 'Need more proof', evidenceIds: [] },
    ],
    journalThoughtLeadership: {
      summary: 'Journal summary.',
      alignmentWithPortfolio: 'Aligned.',
      suggestedTopics: ['Architecture', 'Architecture'],
    },
    priorityActionPlan: [
      {
        priority: 'HIGH',
        category: 'PROOF_BUILDING',
        title: 'Add project',
        rationale: 'Missing projects',
        expectedImpact: 'Improves proof',
        targetPath: '/admin/projects',
      },
    ],
    ...overrides,
  };
}

const DEFAULT_EXTRAS = {
  recentRevisions: [],
  careerAiCrossSignals: {
    analyzedJdCount: 0,
    averageJdScore: null,
    topRecurringGaps: [],
  },
  now: new Date('2026-01-01T00:00:00.000Z'),
};

describe('insights deterministic helpers', () => {
  it('normalizes technology aliases, strips version suffixes, and preserves intrinsic digits', () => {
    assert.equal(normalizeTechToken('Vue.js (Composition API)'), normalizeTechToken('vue'));
    assert.equal(normalizeTechToken('PostgreSQL 16'), normalizeTechToken('PostgreSQL'));
    assert.equal(normalizeTechToken('PostgreSQL'), normalizeTechToken('Postgres'));
    assert.equal(normalizeTechToken('React 19'), normalizeTechToken('React'));
    assert.equal(normalizeTechToken('Node.js 22'), normalizeTechToken('nodejs'));
    assert.equal(normalizeTechToken('AWS S3'), 'aws');
    assert.equal(normalizeTechToken('OAuth2'), 'oauth2');
    assert.equal(normalizeTechToken('HTTP2'), 'http2');
  });

  it('detects quantified achievement metrics and rejects vague statements', () => {
    assert.equal(isQuantifiedAchievement('Reduced latency by 45%'), true);
    assert.equal(isQuantifiedAchievement('Served 10k active users with 20ms response time'), true);
    assert.equal(isQuantifiedAchievement('Built 50+ reusable components'), true);
    assert.equal(isQuantifiedAchievement('Worked with team members on backend services'), false);
  });

  it('merges overlapping work experience intervals without double counting', () => {
    const months = computeMergedExperienceMonths(
      [
        { startDate: '2024-01-01', endDate: '2025-01-01', isCurrent: false },
        { startDate: '2024-06-01', endDate: '2025-01-01', isCurrent: false },
      ],
      new Date('2026-01-01T00:00:00.000Z'),
    );
    assert.equal(months, 12);
  });

  it('classifies internship/trainee roles accurately without false positives on Internal titles', () => {
    assert.equal(isInternshipRole('Software Engineer Intern'), true);
    assert.equal(isInternshipRole('Backend Internship'), true);
    assert.equal(isInternshipRole('Engineering Trainee'), true);
    assert.equal(isInternshipRole('Co-op Developer'), true);
    assert.equal(isInternshipRole('Thực tập sinh Backend'), true);
    assert.equal(isInternshipRole('Internal Tools Engineer'), false);
    assert.equal(isInternshipRole('Fresher Developer'), false);
    assert.equal(isInternshipRole('Junior Engineer'), false);
  });
});

describe('computeDeterministicInsights', () => {
  it('cross-checks skills, unlisted tech, expiring certs, and scoring breakdown', () => {
    const skillVueId = randomUUID();
    const skillGoId = randomUUID();
    const projId = randomUUID();
    const certId = randomUUID();

    const snapshot = createBaseSnapshot({
      skills: [
        { id: skillVueId, name: 'Vue.js', category: 'Frontend', proficiency: 'CORE', featured: true },
        { id: skillGoId, name: 'Go', category: 'Backend', proficiency: 'EXPLORING', featured: false },
      ],
      experiences: [
        {
          id: randomUUID(),
          company: 'Acme',
          role: 'Engineer',
          location: 'HCMC',
          workMode: 'ONSITE',
          startDate: '2024-01-01',
          endDate: '2025-01-01',
          isCurrent: false,
          summary: 'Built web apps.',
          achievements: ['Cut API latency by 35%'],
          techStack: ['Vue', 'Redis'],
        },
      ],
      projects: [
        {
          id: projId,
          title: 'TARA',
          slug: 'tara',
          summary: 'Portfolio platform',
          description: 'Full-stack portfolio with evidence scoring.',
          role: 'Lead Developer',
          context: 'PERSONAL',
          organization: null,
          teamSize: 1,
          contributions: ['Designed API and DB schema'],
          startDate: '2025-01-01',
          endDate: null,
          isCurrent: true,
          techStack: ['Vue.js', 'PostgreSQL 16'],
          repoUrl: 'https://github.com/example/tara',
          liveUrl: 'https://tara.example.test',
          videoUrl: null,
          hasThumbnail: true,
          galleryCount: 1,
          featured: true,
        },
      ],
      education: [
        {
          id: randomUUID(),
          institution: 'Tech University',
          degree: 'B.Sc.',
          fieldOfStudy: 'CS',
          startDate: '2020-09-01',
          endDate: '2024-06-01',
          isCurrent: false,
          highlights: ['Dean list'],
          hasLogo: true,
        },
      ],
      certifications: [
        {
          id: certId,
          name: 'Cloud Cert',
          issuer: 'Cloud',
          issueDate: '2023-01-01',
          expiryDate: '2026-01-20',
          credentialId: 'CERT-1',
          credentialUrl: 'https://certs.example.test/1',
          hasImage: true,
        },
      ],
    });

    const result = computeDeterministicInsights(snapshot, 'hash-123', DEFAULT_EXTRAS);

    assert.equal(result.scoringEngineVersion, INSIGHTS_SCORING_ENGINE_VERSION);
    assert.equal(result.completenessBreakdown.profile.maxScore, 15);
    assert.equal(result.completenessBreakdown.skills.maxScore, 25);
    assert.equal(result.completenessBreakdown.experienceProjects.maxScore, 40);
    assert.equal(result.completenessBreakdown.credentials.maxScore, 8);
    assert.equal(result.completenessBreakdown.journal.maxScore, 12);
    assert.deepEqual(
      result.skillMatrix.provenSkills.map((s) => s.name),
      ['Vue.js'],
    );
    assert.deepEqual(
      result.skillMatrix.unprovenSkills.map((s) => s.name),
      ['Go'],
    );
    const unlistedNames = result.skillMatrix.unlistedTech.map((u) => normalizeTechToken(u.name));
    assert.ok(unlistedNames.includes('redis'));
    assert.ok(unlistedNames.includes('postgresql'));
    assert.equal(result.credentialsHealth.expiringSoonCerts, 1);
    assert.equal(result.experienceDepth.totalExperienceMonths, 12);
    assert.equal(result.experienceDepth.internRoles, 0);
    assert.equal(result.experienceDepth.internExperienceMonths, 0);
    assert.equal(result.experienceDepth.nonInternExperienceMonths, 12);
    assert.equal(result.experienceDepth.quantifiedRatioPercent, 100);
  });

  it('recognizes composite skill names, implied concepts, and skills proven only in prose', () => {
    const skill = (name: string) => ({
      id: randomUUID(),
      name,
      category: 'Any',
      proficiency: 'PROFICIENT' as const,
      featured: false,
    });
    const snapshot = createBaseSnapshot({
      skills: ['Docker & Docker Compose', 'SQL', 'OpenAPI / Swagger', 'Git', 'Kubernetes'].map(skill),
      experiences: [
        {
          id: randomUUID(),
          company: 'Acme',
          role: 'Engineer',
          location: null,
          workMode: null,
          startDate: '2024-01-01',
          endDate: '2025-01-01',
          isCurrent: false,
          summary: 'Reviewed pull requests on GitHub and documented the API with OpenAPI.',
          achievements: [],
          techStack: ['Docker', 'PostgreSQL 16'],
        },
      ],
    });
    const { skillMatrix } = computeDeterministicInsights(snapshot, 'hash', DEFAULT_EXTRAS);
    assert.deepEqual(
      skillMatrix.unprovenSkills.map((s) => s.name),
      ['Kubernetes'],
    );
    assert.deepEqual(
      skillMatrix.unlistedTech.map((t) => t.name),
      ['PostgreSQL 16'],
    );
  });

  it('ignores past roles without an end date instead of counting them until today', () => {
    const months = computeMergedExperienceMonths(
      [{ startDate: '2024-01-01', endDate: null, isCurrent: false }],
      new Date('2026-12-01T00:00:00Z'),
    );
    assert.equal(months, 0);
  });

  it('partitions intern vs non-intern experience roles and months', () => {
    const snapshot = createBaseSnapshot({
      experiences: [
        {
          id: randomUUID(),
          company: 'StartCo',
          role: 'Backend Intern',
          location: 'HCMC',
          workMode: 'ONSITE',
          startDate: '2025-06-01',
          endDate: '2025-09-01',
          isCurrent: false,
          summary: 'Interned on REST APIs.',
          achievements: ['Built 3 endpoints'],
          techStack: ['Node.js'],
        },
        {
          id: randomUUID(),
          company: 'ProdCo',
          role: 'Junior Backend Developer',
          location: 'HCMC',
          workMode: 'HYBRID',
          startDate: '2025-09-01',
          endDate: '2026-01-01',
          isCurrent: false,
          summary: 'Full-time backend role.',
          achievements: ['Reduced p95 latency by 20%'],
          techStack: ['TypeScript'],
        },
      ],
    });

    const result = computeDeterministicInsights(snapshot, 'h-intern-split', DEFAULT_EXTRAS);
    assert.equal(result.experienceDepth.totalRoles, 2);
    assert.equal(result.experienceDepth.internRoles, 1);
    assert.equal(result.experienceDepth.internExperienceMonths, 3);
    assert.equal(result.experienceDepth.nonInternExperienceMonths, 4);
    assert.equal(result.experienceDepth.totalExperienceMonths, 7);
  });

  it('awards 0 certification points when all certifications are expired', () => {
    const expiredSnap = createBaseSnapshot({
      certifications: [
        {
          id: randomUUID(),
          name: 'Expired Cloud Cert',
          issuer: 'Cloud',
          issueDate: '2020-01-01',
          expiryDate: '2024-01-01',
          credentialId: 'OLD-1',
          credentialUrl: 'https://certs.example.test/old',
          hasImage: true,
        },
      ],
    });
    const noCertSnap = createBaseSnapshot({
      profile: expiredSnap.profile,
      certifications: [],
    });

    const expiredRes = computeDeterministicInsights(expiredSnap, 'h1', DEFAULT_EXTRAS);
    const noCertRes = computeDeterministicInsights(noCertSnap, 'h2', DEFAULT_EXTRAS);

    assert.equal(expiredRes.credentialsHealth.expiredCerts, 1);
    assert.equal(expiredRes.completenessBreakdown.credentials.score, 0);
    assert.equal(
      expiredRes.completenessBreakdown.credentials.score,
      noCertRes.completenessBreakdown.credentials.score,
    );
  });

  it('distinguishes ARTICLE vs PRINCIPLE journal posts and emits DEC-061 metrics', () => {
    const principleOnly = createBaseSnapshot({
      journalProfile: {
        id: randomUUID(),
        headline: 'Engineering Journal',
        subheadline: null,
        storyMarkdown: 'Story',
        futureMarkdown: 'Future',
        values: [{ title: 'Clarity' }, { title: 'Ownership' }],
        horizons: [{ title: 'Systems' }, { title: 'AI' }],
      },
      journalPosts: [
        {
          id: randomUUID(),
          kind: 'PRINCIPLE',
          title: 'Evidence First',
          slug: 'evidence-first',
          excerpt: 'Why evidence matters.',
          contentExcerpt: 'Every claim links back to shipped code.',
          category: 'Engineering',
          readingTimeMinutes: 3,
          featured: false,
          publishedAt: '2026-01-01',
          contentWordCount: 450,
          linkedEvidenceCount: 2,
          linkedEvidenceLabels: ['Project: TARA', 'Exp: Engineer @ Acme'],
        },
      ],
    });

    const withArticles = createBaseSnapshot({
      ...principleOnly,
      journalPosts: [
        ...principleOnly.journalPosts,
        {
          id: randomUUID(),
          kind: 'ARTICLE',
          title: 'Scoring Engine 2.0',
          slug: 'scoring-engine-2',
          excerpt: 'Monotonic rubric design.',
          contentExcerpt: 'Deep dive into deterministic caps and evidence binding.',
          category: 'Architecture',
          readingTimeMinutes: 6,
          featured: true,
          publishedAt: '2026-01-01',
          contentWordCount: 1200,
          linkedEvidenceCount: 1,
          linkedEvidenceLabels: ['Project: TARA'],
        },
      ],
    });

    const principleRes = computeDeterministicInsights(principleOnly, 'p1', DEFAULT_EXTRAS);
    const articleRes = computeDeterministicInsights(withArticles, 'p2', DEFAULT_EXTRAS);

    assert.equal(principleRes.journalMetrics.articleCount, 0);
    assert.equal(principleRes.journalMetrics.principlePostCount, 1);
    assert.equal(principleRes.journalMetrics.evidenceBackedPostsCount, 1);
    assert.ok(principleRes.auditChecklist.some((item) => item.id === 'no-journal-articles'));

    assert.equal(articleRes.journalMetrics.articleCount, 1);
    assert.equal(articleRes.journalMetrics.principlePostCount, 1);
    assert.equal(articleRes.journalMetrics.evidenceBackedPostsCount, 2);
    assert.ok(
      articleRes.completenessBreakdown.journal.score >
        principleRes.completenessBreakdown.journal.score,
    );
  });

  it('maintains monotonicity when adding real proof across skills, achievements, projects, and journal', () => {
    const skillId = randomUUID();
    const projId = randomUUID();

    const baseline = createBaseSnapshot({
      skills: [
        { id: skillId, name: 'TypeScript', category: 'Backend', proficiency: 'CORE', featured: true },
      ],
      experiences: [
        {
          id: randomUUID(),
          company: 'Acme',
          role: 'Engineer',
          location: null,
          workMode: null,
          startDate: '2024-06-01',
          endDate: '2025-01-01',
          isCurrent: false,
          summary: 'Worked on APIs.',
          achievements: ['Maintained endpoints'],
          techStack: [],
        },
      ],
      projects: [
        {
          id: projId,
          title: 'TARA',
          slug: 'tara',
          summary: 'Portfolio',
          description: 'Short summary.',
          role: null,
          context: 'PERSONAL',
          organization: null,
          teamSize: 1,
          contributions: [],
          startDate: null,
          endDate: null,
          isCurrent: false,
          techStack: [],
          repoUrl: null,
          liveUrl: null,
          videoUrl: null,
          hasThumbnail: false,
          galleryCount: 0,
          featured: false,
        },
      ],
    });

    const enriched = createBaseSnapshot({
      ...baseline,
      experiences: [
        {
          ...baseline.experiences[0]!,
          achievements: ['Reduced API p95 latency by 42% across 120 req/s'],
          techStack: ['TypeScript'],
        },
      ],
      projects: [
        {
          ...baseline.projects[0]!,
          description: 'A'.repeat(550),
          contributions: ['Architected scoring engine', 'Built CI/CD pipeline'],
          startDate: '2025-01-01',
          techStack: ['TypeScript'],
          liveUrl: 'https://tara.example.test',
          repoUrl: 'https://github.com/example/tara',
        },
      ],
      journalPosts: [
        {
          id: randomUUID(),
          kind: 'ARTICLE',
          title: 'Production Architecture',
          slug: 'production-architecture',
          excerpt: 'Notes from shipping.',
          contentExcerpt: 'Detailed breakdown of caching and transactional writes.',
          category: 'Architecture',
          readingTimeMinutes: 5,
          featured: true,
          publishedAt: '2026-01-01',
          contentWordCount: 900,
          linkedEvidenceCount: 1,
          linkedEvidenceLabels: ['Project: TARA'],
        },
      ],
    });

    const baseDet = computeDeterministicInsights(baseline, 'b1', DEFAULT_EXTRAS);
    const enrichedDet = computeDeterministicInsights(enriched, 'e1', DEFAULT_EXTRAS);

    assert.ok(enrichedDet.completenessScore > baseDet.completenessScore);
    assert.ok(
      enrichedDet.completenessBreakdown.skills.score >=
        baseDet.completenessBreakdown.skills.score,
    );
    assert.ok(
      enrichedDet.completenessBreakdown.experienceProjects.score >
        baseDet.completenessBreakdown.experienceProjects.score,
    );
    assert.ok(
      enrichedDet.completenessBreakdown.journal.score >
        baseDet.completenessBreakdown.journal.score,
    );
  });
});

describe('formatPublishedInsightsPrompt', () => {
  it('omits Completeness Score to prevent anchoring and includes Journal body excerpt and wordCount', () => {
    const postId = randomUUID();
    const snapshot = createBaseSnapshot({
      journalPosts: [
        {
          id: postId,
          kind: 'ARTICLE',
          title: 'Designing Idempotent APIs',
          slug: 'idempotent-apis',
          excerpt: 'How to prevent duplicate writes.',
          contentExcerpt: 'Idempotency keys backed by unique constraints prevent race conditions.',
          category: 'Backend',
          readingTimeMinutes: 4,
          featured: false,
          publishedAt: '2026-01-01',
          contentWordCount: 820,
          linkedEvidenceCount: 1,
          linkedEvidenceLabels: ['Project: TARA'],
        },
      ],
    });
    const det = computeDeterministicInsights(snapshot, 'hash-prompt', DEFAULT_EXTRAS);
    const promptText = formatPublishedInsightsPrompt(snapshot, det);

    assert.equal(promptText.includes('Completeness Score:'), false);
    assert.ok(promptText.includes('DETERMINISTIC TELEMETRY (FACTS ONLY'));
    assert.ok(promptText.includes('820w'));
    assert.ok(promptText.includes('Body Excerpt: Idempotency keys backed by unique constraints'));
    assert.ok(promptText.includes('Linked Portfolio Proof: Project: TARA'));
  });

  it('emits [INTERNSHIP]/[COMMERCIAL] role tags and non-intern vs internship tenure telemetry', () => {
    const snapshot = createBaseSnapshot({
      experiences: [
        {
          id: randomUUID(),
          company: 'StartCo',
          role: 'Software Engineer Intern',
          location: 'HCMC',
          workMode: 'ONSITE',
          startDate: '2025-06-01',
          endDate: '2025-09-01',
          isCurrent: false,
          summary: 'Interned on APIs.',
          achievements: [],
          techStack: ['TypeScript'],
        },
        {
          id: randomUUID(),
          company: 'ProdCo',
          role: 'Internal Tools Engineer',
          location: 'HCMC',
          workMode: 'REMOTE',
          startDate: '2025-09-01',
          endDate: '2026-01-01',
          isCurrent: false,
          summary: 'Built internal tooling.',
          achievements: [],
          techStack: ['Vue'],
        },
      ],
    });

    const det = computeDeterministicInsights(snapshot, 'hash-exp-split', DEFAULT_EXTRAS);
    const promptText = formatPublishedInsightsPrompt(snapshot, det);

    assert.ok(promptText.includes('2 roles (1 non-intern, 1 internship/trainee)'));
    assert.ok(promptText.includes('(4 non-intern months, 3 internship months)'));
    assert.ok(promptText.includes('[INTERNSHIP] Software Engineer Intern @ StartCo'));
    assert.ok(promptText.includes('[COMMERCIAL] Internal Tools Engineer @ ProdCo'));
  });
});

describe('buildGroundedInsightsReport', () => {
  it('strips unknown evidenceIds, normalizes targetPaths, and enforces canonical 5 pillars', () => {
    const profileId = randomUUID();
    const skillId = randomUUID();
    const expId = randomUUID();
    const projId = randomUUID();
    const certId = randomUUID();
    const postId = randomUUID();
    const fakeId = randomUUID();

    const snapshot = createBaseSnapshot({
      profile: {
        id: profileId,
        fullName: 'Owner',
        nickname: null,
        headline: 'Dev',
        bioShort: 'Bio',
        bioLong: 'Bio long narrative',
        location: null,
        openToWork: true,
        contactEmail: null,
        hasAvatar: false,
        socialLinksCount: 0,
        defaultLocale: 'en',
      },
      skills: [
        { id: skillId, name: 'TypeScript', category: 'Backend', proficiency: 'CORE', featured: true },
      ],
      experiences: [
        {
          id: expId,
          company: 'Acme',
          role: 'Engineer',
          location: null,
          workMode: null,
          startDate: '2024-01-01',
          endDate: '2025-01-01',
          isCurrent: false,
          summary: 'Summary',
          achievements: ['Cut latency by 25%'],
          techStack: ['TypeScript'],
        },
      ],
      projects: [
        {
          id: projId,
          title: 'TARA',
          slug: 'tara',
          summary: 'Summary',
          description: 'Description',
          role: null,
          context: 'PERSONAL',
          organization: null,
          teamSize: 1,
          contributions: [],
          startDate: null,
          endDate: null,
          isCurrent: false,
          techStack: ['TypeScript'],
          repoUrl: 'https://github.com/example/tara',
          liveUrl: null,
          videoUrl: null,
          hasThumbnail: false,
          galleryCount: 0,
          featured: false,
        },
      ],
      certifications: [
        {
          id: certId,
          name: 'Cert',
          issuer: 'Issuer',
          issueDate: '2024-01-01',
          expiryDate: null,
          credentialId: null,
          credentialUrl: 'https://certs.example.test/1',
          hasImage: false,
        },
      ],
      journalPosts: [
        {
          id: postId,
          kind: 'ARTICLE',
          title: 'Post',
          slug: 'post',
          excerpt: 'Excerpt',
          contentExcerpt: 'Body content excerpt',
          category: 'Backend',
          readingTimeMinutes: 4,
          featured: false,
          publishedAt: '2026-01-01',
          contentWordCount: 600,
          linkedEvidenceCount: 0,
          linkedEvidenceLabels: [],
        },
      ],
    });

    const det = computeDeterministicInsights(snapshot, 'h-full', DEFAULT_EXTRAS);
    const { validSourceIds } = buildPublishedEvidenceMetadata(snapshot);

    // Duplicate SKILLS, omit CREDENTIALS, include fake UUID and unsafe targetPath
    const draft = createDraft({
      pillarAssessments: [
        { pillar: 'SKILLS', score: 90, headline: 'S1', summary: 'First', evidenceIds: [skillId, fakeId] },
        { pillar: 'SKILLS', score: 10, headline: 'S2', summary: 'Dup', evidenceIds: [] },
        { pillar: 'EXPERIENCE', score: 80, headline: 'E', summary: 'Exp', evidenceIds: [expId] },
        { pillar: 'PROJECTS', score: 85, headline: 'P', summary: 'Proj', evidenceIds: [projId] },
        { pillar: 'JOURNAL', score: 70, headline: 'J', summary: 'Jour', evidenceIds: [postId] },
      ],
      strengths: [{ title: 'Focus', detail: 'Detail', evidenceIds: [fakeId] }],
      weaknessesAndGaps: [
        { title: 'Gap', severity: 'HIGH', detail: 'Detail', evidenceIds: [projId] },
      ],
      priorityActionPlan: [
        {
          priority: 'HIGH',
          category: 'PROOF_BUILDING',
          title: 'Add project',
          rationale: 'Missing proof',
          expectedImpact: 'Improves score',
          targetPath: 'https://evil.example/phish',
        },
      ],
    });

    const report = buildGroundedInsightsReport(draft, snapshot, det, validSourceIds);

    assert.deepEqual(
      report.pillarAssessments.map((p) => p.pillar),
      [...InsightsPillarValues],
    );
    assert.deepEqual(report.pillarAssessments[0]!.evidenceIds, [skillId]);
    assert.equal(report.pillarAssessments[0]!.score, 90);
    // CREDENTIALS was omitted -> filled at 0 and tracked
    assert.equal(report.pillarAssessments[3]!.pillar, 'CREDENTIALS');
    assert.equal(report.pillarAssessments[3]!.score, 0);
    assert.deepEqual(report.scoringMeta?.missingPillarsFilled, ['CREDENTIALS']);

    // aiReadinessScore = round(90*0.20 + 80*0.25 + 85*0.30 + 0*0.10 + 70*0.15) = round(18+20+25.5+0+10.5) = 74
    const expectedAi = Math.round(
      90 * INSIGHTS_PILLAR_WEIGHTS.SKILLS +
        80 * INSIGHTS_PILLAR_WEIGHTS.EXPERIENCE +
        85 * INSIGHTS_PILLAR_WEIGHTS.PROJECTS +
        0 * INSIGHTS_PILLAR_WEIGHTS.CREDENTIALS +
        70 * INSIGHTS_PILLAR_WEIGHTS.JOURNAL,
    );
    assert.equal(report.aiReadinessScore, expectedAi);
    assert.equal(report.journalThoughtLeadership.score, 70);
    assert.deepEqual(report.strengths[0]!.evidenceIds, []);
    assert.equal(report.priorityActionPlan[0]!.targetPath, '/admin');
    assert.deepEqual(report.recruiterPositioning.coreDomains, ['Backend']);
  });

  it('enforces anti-inflation caps on empty, unproven, ungrounded pillars and missing profile', () => {
    const skillId = randomUUID();
    const projId = randomUUID();
    const postId = randomUUID();

    const snapshot = createBaseSnapshot({
      profile: null,
      skills: [
        { id: skillId, name: 'Rust', category: 'Systems', proficiency: 'CORE', featured: true },
      ],
      experiences: [],
      projects: [
        {
          id: projId,
          title: 'CLI Tool',
          slug: 'cli-tool',
          summary: 'Summary',
          description: 'Description',
          role: null,
          context: 'PERSONAL',
          organization: null,
          teamSize: 1,
          contributions: [],
          startDate: null,
          endDate: null,
          isCurrent: false,
          techStack: [],
          repoUrl: null,
          liveUrl: null,
          videoUrl: null,
          hasThumbnail: false,
          galleryCount: 0,
          featured: false,
        },
      ],
      education: [],
      certifications: [],
      journalProfile: null,
      journalPosts: [
        {
          id: postId,
          kind: 'PRINCIPLE',
          title: 'Principle Only',
          slug: 'principle-only',
          excerpt: 'Excerpt',
          contentExcerpt: 'Principle body',
          category: 'Engineering',
          readingTimeMinutes: 2,
          featured: false,
          publishedAt: '2026-01-01',
          contentWordCount: 300,
          linkedEvidenceCount: 0,
          linkedEvidenceLabels: [],
        },
      ],
    });

    const det = computeDeterministicInsights(snapshot, 'h-caps', DEFAULT_EXTRAS);
    const { validSourceIds } = buildPublishedEvidenceMetadata(snapshot);

    // LLM over-scores every pillar to 95 with empty citations
    const inflatedDraft = createDraft({
      recruiterPositioning: {
        inferredRole: 'Engineer',
        perceivedSeniority: 'Junior',
        confidence: 'LOW',
        coreDomains: ['Systems'],
        recruiterSummary30s: 'Early portfolio.',
        brandConsistencyScore: 92,
        brandConsistencyVerdict: 'Inflated.',
      },
      pillarAssessments: InsightsPillarValues.map((pillar) => ({
        pillar,
        score: 95,
        headline: 'Inflated',
        summary: 'Inflated',
        evidenceIds: [],
      })),
    });

    const report = buildGroundedInsightsReport(inflatedDraft, snapshot, det, validSourceIds);
    const byPillar = new Map(report.pillarAssessments.map((p) => [p.pillar, p.score]));

    // SKILLS has data (1 skill) but 0 proven -> cap 55
    assert.equal(byPillar.get('SKILLS'), 55);
    // EXPERIENCE empty -> cap 15
    assert.equal(byPillar.get('EXPERIENCE'), 15);
    // PROJECTS has data without live/repo/video -> cap 70
    assert.equal(byPillar.get('PROJECTS'), 70);
    // CREDENTIALS empty -> cap 15
    assert.equal(byPillar.get('CREDENTIALS'), 15);
    // JOURNAL has only PRINCIPLE post -> cap 70
    assert.equal(byPillar.get('JOURNAL'), 70);

    // Missing profile caps brandConsistencyScore at 40
    assert.equal(report.recruiterPositioning.brandConsistencyScore, 40);
    // Empty experiences cap Junior -> Fresher
    assert.equal(report.recruiterPositioning.perceivedSeniority, 'Fresher');
    assert.equal(report.scoringMeta?.seniorityCalibration?.wasCapped, true);
    assert.equal(report.scoringMeta?.cappedPillars.length, 5);
    assert.deepEqual(report.scoringMeta?.ungroundedPillars, [
      'SKILLS',
      'PROJECTS',
      'JOURNAL',
    ]);
  });

  it('caps 3-month intern + strong personal projects from Mid-Level down to Fresher and strips inflated role prefix', () => {
    const expId = randomUUID();
    const projId = randomUUID();
    const skillId = randomUUID();

    const snapshot = createBaseSnapshot({
      skills: [
        { id: skillId, name: 'TypeScript', category: 'Backend', proficiency: 'CORE', featured: true },
      ],
      experiences: [
        {
          id: expId,
          company: 'TechCorp',
          role: 'Backend Engineer Intern',
          location: 'HCMC',
          workMode: 'ONSITE',
          startDate: '2025-07-01',
          endDate: '2025-10-01',
          isCurrent: false,
          summary: '3-month internship building API endpoints.',
          achievements: ['Improved query speed by 25%'],
          techStack: ['TypeScript'],
        },
      ],
      projects: [
        {
          id: projId,
          title: 'TARA',
          slug: 'tara',
          summary: 'Full-stack AI career platform',
          description: 'X'.repeat(600),
          role: 'Solo Architect',
          context: 'PERSONAL',
          organization: null,
          teamSize: 1,
          contributions: ['Designed API', 'Built frontend'],
          startDate: '2025-01-01',
          endDate: null,
          isCurrent: true,
          techStack: ['TypeScript'],
          repoUrl: 'https://github.com/example/tara',
          liveUrl: 'https://tara.example.test',
          videoUrl: null,
          hasThumbnail: true,
          galleryCount: 2,
          featured: true,
        },
      ],
    });

    const det = computeDeterministicInsights(snapshot, 'h-intern-cap', DEFAULT_EXTRAS);
    const { validSourceIds } = buildPublishedEvidenceMetadata(snapshot);

    const overclassifiedDraft = createDraft({
      recruiterPositioning: {
        inferredRole: 'Mid-Level Full-Stack Engineer',
        perceivedSeniority: 'Mid-Level',
        confidence: 'HIGH',
        coreDomains: ['Full-Stack'],
        recruiterSummary30s: 'Strong engineering projects.',
        brandConsistencyScore: 88,
        brandConsistencyVerdict: 'Consistent.',
      },
      pillarAssessments: InsightsPillarValues.map((pillar) => ({
        pillar,
        score: 80,
        headline: `${pillar} h`,
        summary: `${pillar} s`,
        evidenceIds: pillar === 'EXPERIENCE' ? [expId] : [projId],
      })),
    });

    const cappedReport = buildGroundedInsightsReport(
      overclassifiedDraft,
      snapshot,
      det,
      validSourceIds,
    );
    assert.equal(cappedReport.recruiterPositioning.perceivedSeniority, 'Fresher');
    assert.equal(cappedReport.recruiterPositioning.inferredRole, 'Full-Stack Engineer');
    assert.equal(cappedReport.scoringMeta?.seniorityCalibration?.rawSeniority, 'Mid-Level');
    assert.equal(cappedReport.scoringMeta?.seniorityCalibration?.finalSeniority, 'Fresher');
    assert.equal(cappedReport.scoringMeta?.seniorityCalibration?.wasCapped, true);

    const internDraft = createDraft({
      recruiterPositioning: {
        inferredRole: 'Backend Engineer',
        perceivedSeniority: 'Intern',
        confidence: 'HIGH',
        coreDomains: ['Backend'],
        recruiterSummary30s: 'Promising intern.',
        brandConsistencyScore: 82,
        brandConsistencyVerdict: 'Consistent.',
      },
    });
    const internReport = buildGroundedInsightsReport(internDraft, snapshot, det, validSourceIds);
    assert.equal(internReport.recruiterPositioning.perceivedSeniority, 'Intern');
    assert.equal(internReport.scoringMeta?.seniorityCalibration?.wasCapped, false);
  });

  it('enforces seniority ceilings for enrolled students (Intern), 12-mo Junior, and 36-mo Mid-Level', () => {
    const enrolledStudentSnap = createBaseSnapshot({
      education: [
        {
          id: randomUUID(),
          institution: 'University',
          degree: 'B.Sc.',
          fieldOfStudy: 'CS',
          startDate: '2022-09-01',
          endDate: null,
          isCurrent: true,
          highlights: [],
          hasLogo: false,
        },
      ],
    });
    const studentDet = computeDeterministicInsights(enrolledStudentSnap, 'h-stu', DEFAULT_EXTRAS);
    assert.equal(resolveSeniorityCeiling(enrolledStudentSnap, studentDet).maxTier, 'Intern');

    const juniorSnap = createBaseSnapshot({
      experiences: [
        {
          id: randomUUID(),
          company: 'Acme',
          role: 'Software Engineer',
          location: null,
          workMode: null,
          startDate: '2025-01-01',
          endDate: '2026-01-01',
          isCurrent: false,
          summary: '12 months commercial.',
          achievements: [],
          techStack: [],
        },
      ],
    });
    const juniorDet = computeDeterministicInsights(juniorSnap, 'h-jr', DEFAULT_EXTRAS);
    const juniorIds = buildPublishedEvidenceMetadata(juniorSnap).validSourceIds;
    assert.equal(resolveSeniorityCeiling(juniorSnap, juniorDet).maxTier, 'Junior');

    const juniorAllowed = buildGroundedInsightsReport(
      createDraft({
        recruiterPositioning: {
          inferredRole: 'Junior Software Engineer',
          perceivedSeniority: 'Junior',
          confidence: 'MEDIUM',
          coreDomains: ['Backend'],
          recruiterSummary30s: 'Solid junior.',
          brandConsistencyScore: 80,
          brandConsistencyVerdict: 'Aligned.',
        },
      }),
      juniorSnap,
      juniorDet,
      juniorIds,
    );
    assert.equal(juniorAllowed.recruiterPositioning.perceivedSeniority, 'Junior');
    assert.equal(juniorAllowed.scoringMeta?.seniorityCalibration?.wasCapped, false);

    const juniorCapped = buildGroundedInsightsReport(
      createDraft({
        recruiterPositioning: {
          inferredRole: 'Senior Software Engineer',
          perceivedSeniority: 'Senior',
          confidence: 'MEDIUM',
          coreDomains: ['Backend'],
          recruiterSummary30s: 'Inflated senior.',
          brandConsistencyScore: 80,
          brandConsistencyVerdict: 'Aligned.',
        },
      }),
      juniorSnap,
      juniorDet,
      juniorIds,
    );
    assert.equal(juniorCapped.recruiterPositioning.perceivedSeniority, 'Junior');
    assert.equal(juniorCapped.recruiterPositioning.inferredRole, 'Software Engineer');
    assert.equal(juniorCapped.scoringMeta?.seniorityCalibration?.wasCapped, true);

    const midSnap = createBaseSnapshot({
      experiences: [
        {
          id: randomUUID(),
          company: 'Acme',
          role: 'Software Engineer',
          location: null,
          workMode: null,
          startDate: '2023-01-01',
          endDate: '2026-01-01',
          isCurrent: false,
          summary: '36 months commercial.',
          achievements: [],
          techStack: [],
        },
      ],
    });
    const midDet = computeDeterministicInsights(midSnap, 'h-mid', DEFAULT_EXTRAS);
    const midIds = buildPublishedEvidenceMetadata(midSnap).validSourceIds;
    assert.equal(resolveSeniorityCeiling(midSnap, midDet).maxTier, 'Mid-Level');

    const midAllowed = buildGroundedInsightsReport(
      createDraft({
        recruiterPositioning: {
          inferredRole: 'Mid-Level Software Engineer',
          perceivedSeniority: 'Mid-Level',
          confidence: 'HIGH',
          coreDomains: ['Backend'],
          recruiterSummary30s: 'Mid-level engineer.',
          brandConsistencyScore: 85,
          brandConsistencyVerdict: 'Aligned.',
        },
      }),
      midSnap,
      midDet,
      midIds,
    );
    assert.equal(midAllowed.recruiterPositioning.perceivedSeniority, 'Mid-Level');
    assert.equal(midAllowed.scoringMeta?.seniorityCalibration?.wasCapped, false);

    const midCapped = buildGroundedInsightsReport(
      createDraft({
        recruiterPositioning: {
          inferredRole: 'Senior Software Engineer',
          perceivedSeniority: 'Senior',
          confidence: 'HIGH',
          coreDomains: ['Backend'],
          recruiterSummary30s: 'Overstated.',
          brandConsistencyScore: 85,
          brandConsistencyVerdict: 'Aligned.',
        },
      }),
      midSnap,
      midDet,
      midIds,
    );
    assert.equal(midCapped.recruiterPositioning.perceivedSeniority, 'Mid-Level');
    assert.equal(midCapped.scoringMeta?.seniorityCalibration?.wasCapped, true);
  });
});

describe('LlmPortfolioAssessmentDraftSchema strict JSON schema compatibility', () => {
  it('contains no optional fields across root and nested objects for OpenAI/Gemini strict mode', () => {
    const jsonSchema = toStrictJsonSchema(LlmPortfolioAssessmentDraftSchema);

    function assertAllObjectPropertiesRequired(node: unknown, path = 'root'): void {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach((item, idx) => assertAllObjectPropertiesRequired(item, `${path}[${idx}]`));
        return;
      }

      const record = node as Record<string, unknown>;
      if (record.type === 'object' && record.properties && typeof record.properties === 'object') {
        const propKeys = Object.keys(record.properties as Record<string, unknown>);
        const required = Array.isArray(record.required) ? (record.required as string[]) : [];
        for (const key of propKeys) {
          assert.ok(
            required.includes(key),
            `Strict JSON schema violation at ${path}: property "${key}" is not in required[]`,
          );
        }
      }

      for (const [key, value] of Object.entries(record)) {
        if (key === 'required') continue;
        assertAllObjectPropertiesRequired(value, `${path}.${key}`);
      }
    }

    assertAllObjectPropertiesRequired(jsonSchema);
  });
});
