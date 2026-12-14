import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CompatibilityReportSchema,
  CvContentSchema,
  GenerateCvBodySchema,
  StructuredJdSchema,
  UpdateCvBodySchema,
  type CompatibilityReport,
  type CvContent,
  type LlmCompatibilityAssessment,
  type StructuredJd,
} from '@tara/contracts';
import { buildDeterministicCompatibilityReport } from './analysis/compatibility-engine.js';
import type { ProfileSnapshot } from './analysis/profile-snapshot.port.js';

const PROFILE_ID = '33333333-3333-4333-8333-333333333333';
const SKILL_ID = '11111111-1111-4111-8111-111111111111';

function validStructuredJd(): StructuredJd {
  return {
    schemaVersion: '1.0.0',
    roleTitle: 'Frontend Engineer',
    seniorityLevel: 'Junior',
    domain: 'Web',
    hiringStatus: 'ACTIVE',
    targetTimeline: null,
    region: 'HCMC, Vietnam',
    summary: 'Build Vue applications.',
    responsibilities: [{ respId: 'RESP-01', statement: 'Build UI', keywords: ['Vue'] }],
    requirements: [
      {
        reqId: 'REQ-01',
        category: 'TECHNICAL_SKILL',
        importance: 'MANDATORY',
        originType: 'EXPLICIT',
        statement: 'Vue experience',
        keywords: ['Vue'],
      },
    ],
  };
}

function validReport(): CompatibilityReport {
  const snapshot: ProfileSnapshot = {
    schemaVersion: '1.0.0',
    profile: {
      id: PROFILE_ID,
      fullName: 'Owner',
      nickname: null,
      headline: 'Developer',
      bioShort: 'Vue developer',
      bioLong: '',
      location: null,
      openToWork: true,
      contactEmail: null,
      socialLinks: {},
      defaultLocale: 'en',
    },
    skills: [
      { id: SKILL_ID, name: 'Vue', category: 'Frontend', proficiency: 'CORE', featured: true, status: 'PUBLISHED' },
    ],
    experiences: [],
    projects: [],
    education: [],
    certifications: [],
  };
  const assessment: LlmCompatibilityAssessment = {
    schemaVersion: '1.0.0',
    executiveSummary: { summary: 's', verdict: 'v' },
    categoryRationales: [],
    requirementEvaluations: [
      { reqId: 'REQ-01', matchStatus: 'MATCHED', evidenceIds: ['EV-01'], partialReason: null, missingAspect: null, gapNote: null },
    ],
    experienceGapAnalysis: { yearsAssessment: 'a', seniorityAlignment: 'a', domainGaps: [], summary: 'a' },
    technicalSkillsGapAnalysis: { matched: [], partial: [], missing: [], overqualified: [] },
    projectRelevanceAnalysis: { relevantProjects: [], missingProjectProof: [], summary: 'a' },
    educationCertificationMatch: { status: 'a', details: 'a', notes: 'a' },
    languageSoftSkillsAssessment: { languageStatus: 'a', softSkillsStatus: 'a', notes: 'a' },
    strengths: [],
    weaknesses: [],
    improvementRecommendations: [],
    skillDevelopmentRoadmap: [],
    applicationRecommendations: { shouldApply: 'YES_WITH_TAILORING', positioningStrategy: 'a', summary: 'a' },
    evidenceMap: [
      {
        evidenceId: 'EV-01',
        requirementId: 'REQ-01',
        sourceType: 'SKILL',
        sourceId: SKILL_ID,
        quotedSnippet: 'Vue',
        connectionExplanation: 'Core skill.',
      },
    ],
  };
  return buildDeterministicCompatibilityReport({
    structuredJd: validStructuredJd(),
    assessment,
    snapshot,
    validSourceIds: new Map([
      [PROFILE_ID, 'PROFILE'],
      [SKILL_ID, 'SKILL'],
    ]),
  }).report;
}

function validCv(): CvContent {
  return {
    schemaVersion: '1.0.0',
    header: { fullName: 'Owner', headline: 'Developer', email: null, location: null, links: [] },
    summary: 'Vue developer.',
    skills: [{ category: 'Frontend', items: [{ sourceId: SKILL_ID, name: 'Vue', proficiency: 'CORE' }] }],
    experiences: [],
    projects: [],
    education: [],
    certifications: [],
    languages: [],
    groundedSourceIds: [PROFILE_ID, SKILL_ID],
  };
}

describe('StructuredJdSchema', () => {
  it('accepts a valid payload', () => {
    assert.equal(StructuredJdSchema.safeParse(validStructuredJd()).success, true);
  });

  it('rejects wrong schemaVersion, invalid enums, empty requirements, and missing fields', () => {
    const cases: Array<(jd: Record<string, unknown>) => void> = [
      (jd) => (jd.schemaVersion = '2.0.0'),
      (jd) => (jd.hiringStatus = 'HIRING'),
      (jd) => (jd.requirements = []),
      (jd) => delete jd.summary,
      (jd) => ((jd.requirements as Array<Record<string, unknown>>)[0]!.importance = 'CRITICAL'),
      (jd) => ((jd.requirements as Array<Record<string, unknown>>)[0]!.category = 'HOBBY'),
    ];
    for (const mutate of cases) {
      const jd = structuredClone(validStructuredJd()) as unknown as Record<string, unknown>;
      mutate(jd);
      assert.equal(StructuredJdSchema.safeParse(jd).success, false, mutate.toString());
    }
  });
});

describe('CompatibilityReportSchema', () => {
  it('accepts a report produced by the deterministic engine', () => {
    const result = CompatibilityReportSchema.safeParse(validReport());
    assert.equal(result.success, true, result.success ? '' : JSON.stringify(result.error.issues));
  });

  it('rejects out-of-range scores, invalid verdicts, and missing sections', () => {
    const cases: Array<(r: Record<string, any>) => void> = [
      (r) => (r.overallScore.score = 101),
      (r) => (r.overallScore.score = -1),
      (r) => (r.overallScore.score = 72.5),
      (r) => (r.applicationRecommendations.shouldApply = 'MAYBE'),
      (r) => (r.insufficientDataWarnings.confidenceLevel = 'VERY_HIGH'),
      (r) => delete r.evidenceMap,
      (r) => (r.categoryScores[0].weightEffective = 1.5),
    ];
    for (const mutate of cases) {
      const report = structuredClone(validReport()) as Record<string, any>;
      mutate(report);
      assert.equal(CompatibilityReportSchema.safeParse(report).success, false, mutate.toString());
    }
  });
});

describe('CvContentSchema & CV request bodies', () => {
  it('accepts a valid CV', () => {
    assert.equal(CvContentSchema.safeParse(validCv()).success, true);
  });

  it('rejects empty required text, invalid proficiency, and wrong types', () => {
    const cases: Array<(cv: Record<string, any>) => void> = [
      (cv) => (cv.header.fullName = ''),
      (cv) => (cv.summary = ''),
      (cv) => (cv.skills[0].items[0].proficiency = 'GURU'),
      (cv) => (cv.groundedSourceIds = 'all'),
      (cv) => (cv.schemaVersion = '0.9.0'),
      (cv) => (cv.experiences = [{ sourceId: 'x', company: '', role: 'r', period: 'p', location: null, tailoredBullets: [], included: true }]),
      (cv) => delete cv.languages,
      (cv) => (cv.header.links = [{ label: 'GitHub', url: 'javascript:alert(1)' }]),
      (cv) => (cv.header.links = [{ label: 'Site', url: 'example.com' }]),
      (cv) =>
        (cv.projects = [
          {
            sourceId: SKILL_ID,
            title: 'Proj',
            role: null,
            techStack: [],
            url: 'ftp://example.com',
            tailoredBullets: [],
            included: true,
          },
        ]),
    ];
    for (const mutate of cases) {
      const cv = structuredClone(validCv()) as Record<string, any>;
      mutate(cv);
      assert.equal(CvContentSchema.safeParse(cv).success, false, mutate.toString());
    }
  });

  it('applies generate defaults and validates template / analysis IDs', () => {
    assert.deepEqual(GenerateCvBodySchema.parse({}), { templateId: 'classic-ats' });
    assert.equal(GenerateCvBodySchema.safeParse({ templateId: 'fancy' }).success, false);
    assert.equal(GenerateCvBodySchema.safeParse({ compatibilityAnalysisId: 'abc' }).success, false);
    assert.equal(UpdateCvBodySchema.safeParse({ title: '' }).success, false);
    assert.equal(UpdateCvBodySchema.safeParse({ contentJson: validCv() }).success, true);
    const withMeta = {
      ...validCv(),
      header: {
        ...validCv().header,
        links: [{ label: 'GitHub', url: 'https://github.com/owner' }],
      },
      tailoringMeta: {
        strategyNotes: ['Prioritized Vue experience'],
        targetedKeywords: ['Vue', 'TypeScript'],
        warnings: [],
        draftItemsIncluded: 0,
        profileSnapshotHash: 'abc123',
      },
    };
    assert.equal(CvContentSchema.safeParse(withMeta).success, true);
  });
});
