/**
 * Unit tests for Portfolio Insights deterministic analyzer & AI report sanitization
 * (Stage 5, Step 5.3). DB-free and LLM-free.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, it } from 'node:test';
import { INSIGHTS_SCHEMA_VERSION, type PortfolioAssessmentAiReport } from '@tara/contracts';
import {
  computeDeterministicInsights,
  computeMergedExperienceMonths,
  isQuantifiedAchievement,
  normalizeTechToken,
} from './deterministic-analyzer.js';
import { sanitizeAiReport } from './insights.service.js';
import { buildPublishedEvidenceMetadata, type PublishedPortfolioSnapshot } from './published-snapshot.port.js';

describe('insights deterministic helpers', () => {
  it('normalizes technology aliases and strips parenthetical notes', () => {
    assert.equal(normalizeTechToken('Vue.js (Composition API)'), normalizeTechToken('vue'));
    assert.equal(normalizeTechToken('PostgreSQL 16'), 'postgresql 16');
    assert.equal(normalizeTechToken('PostgreSQL'), normalizeTechToken('Postgres'));
    assert.equal(normalizeTechToken('Node.js'), normalizeTechToken('nodejs'));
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
});

describe('computeDeterministicInsights', () => {
  it('cross-checks skills, unlisted tech, and expiring certifications', () => {
    const skillVueId = randomUUID();
    const skillGoId = randomUUID();
    const projId = randomUUID();
    const certId = randomUUID();

    const snapshot: PublishedPortfolioSnapshot = {
      schemaVersion: INSIGHTS_SCHEMA_VERSION,
      profile: {
        id: randomUUID(),
        fullName: 'Test Owner',
        nickname: null,
        headline: 'Full-stack Developer',
        bioShort: 'Building TypeScript & Vue applications.',
        bioLong: 'Detailed engineering background across web and API systems.',
        location: 'HCMC, Vietnam',
        openToWork: true,
        contactEmail: 'owner@example.test',
        hasAvatar: true,
        socialLinksCount: 3,
        defaultLocale: 'en',
      },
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
          techStack: ['Vue.js', 'PostgreSQL'],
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
      journalProfile: null,
      journalPosts: [],
    };

    const result = computeDeterministicInsights(snapshot, 'hash-123', {
      recentRevisions: [],
      careerAiCrossSignals: {
        analyzedJdCount: 0,
        averageJdScore: null,
        topRecurringGaps: [],
      },
      now: new Date('2026-01-01T00:00:00.000Z'),
    });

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
    assert.equal(result.experienceDepth.quantifiedRatioPercent, 100);
  });
});

describe('sanitizeAiReport', () => {
  it('strips unknown evidenceIds and normalizes unsafe action targetPaths', () => {
    const validId = randomUUID();
    const fakeId = randomUUID();
    const snapshot: PublishedPortfolioSnapshot = {
      schemaVersion: INSIGHTS_SCHEMA_VERSION,
      profile: {
        id: validId,
        fullName: 'Owner',
        nickname: null,
        headline: 'Dev',
        bioShort: 'Bio',
        bioLong: 'Bio long',
        location: null,
        openToWork: true,
        contactEmail: null,
        hasAvatar: false,
        socialLinksCount: 0,
        defaultLocale: 'en',
      },
      skills: [],
      experiences: [],
      projects: [],
      education: [],
      certifications: [],
      journalProfile: null,
      journalPosts: [],
    };
    const { validSourceIds } = buildPublishedEvidenceMetadata(snapshot);

    const raw: PortfolioAssessmentAiReport = {
      schemaVersion: INSIGHTS_SCHEMA_VERSION,
      aiReadinessScore: 82,
      recruiterPositioning: {
        inferredRole: 'Backend Developer',
        perceivedSeniority: 'Junior',
        confidence: 'MEDIUM',
        coreDomains: ['Backend', 'Backend'],
        recruiterSummary30s: 'Solid junior backend foundation.',
        brandConsistencyScore: 80,
        brandConsistencyVerdict: 'Consistent.',
      },
      pillarAssessments: [
        {
          pillar: 'SKILLS',
          score: 85,
          headline: 'Clear headline',
          summary: 'Summary',
          evidenceIds: [validId, fakeId],
        },
      ],
      strengths: [{ title: 'Focus', detail: 'Detail', evidenceIds: [fakeId] }],
      weaknessesAndGaps: [{ title: 'Proof', severity: 'HIGH', detail: 'Need more proof', evidenceIds: [validId] }],
      journalThoughtLeadership: {
        score: 40,
        summary: 'No posts yet.',
        alignmentWithPortfolio: 'Missing.',
        suggestedTopics: ['Architecture'],
      },
      priorityActionPlan: [
        {
          priority: 'HIGH',
          category: 'PROOF_BUILDING',
          title: 'Add project',
          rationale: 'Missing projects',
          expectedImpact: 'Improves proof',
          targetPath: 'https://evil.example/phish',
        },
      ],
    };

    const sanitized = sanitizeAiReport(raw, validSourceIds);
    assert.deepEqual(sanitized.pillarAssessments[0]!.evidenceIds, [validId]);
    assert.deepEqual(sanitized.strengths[0]!.evidenceIds, []);
    assert.equal(sanitized.priorityActionPlan[0]!.targetPath, '/admin');
    assert.deepEqual(sanitized.recruiterPositioning.coreDomains, ['Backend']);
  });
});
