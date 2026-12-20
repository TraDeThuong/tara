import {
  CAREER_AI_SCHEMA_VERSION,
  INSIGHTS_SCHEMA_VERSION,
  type EvidenceSourceType,
} from '@tara/contracts';
import type { z } from 'zod';
import type { LlmProvider, LlmStructuredRequest, LlmStructuredResult } from './llm-provider.interface.js';

interface ExtractedEntity {
  sourceType: EvidenceSourceType;
  sourceId: string;
  snippet: string;
}

function extractSkillAnchors(text: string): ExtractedEntity[] {
  const results: ExtractedEntity[] = [];
  const regex = /([^\n,;•[\]]+?)\s*\((?:CORE|PROFICIENT|EXPLORING)\|([0-9a-f-]{36})\)/gi;
  for (const match of text.matchAll(regex)) {
    const snippet = match[1]?.trim();
    const sourceId = match[2];
    if (snippet && sourceId) {
      results.push({ sourceType: 'SKILL', sourceId, snippet });
    }
  }
  return results;
}

function extractSectionEntities(text: string): ExtractedEntity[] {
  const results: ExtractedEntity[] = [];
  const lines = text.split('\n');
  let currentType: EvidenceSourceType = 'PROJECT';

  for (const line of lines) {
    if (line.startsWith('EXPERIENCES')) currentType = 'EXPERIENCE';
    else if (line.startsWith('PROJECTS')) currentType = 'PROJECT';
    else if (line.startsWith('EDUCATION')) currentType = 'EDUCATION';
    else if (line.startsWith('CERTIFICATIONS')) currentType = 'CERTIFICATION';
    else if (line.startsWith('PROFILE')) currentType = 'PROFILE';

    const match = /\[id:([0-9a-f-]{36})\]/.exec(line);
    if (match?.[1]) {
      // Pick the first clean alphanumeric phrase on the same line so substring verification matches.
      const cleaned = line
        .replace(/\[id:[0-9a-f-]{36}\]/g, '')
        .replace(/^[-*\s]+/, '')
        .split('|')[0]
        ?.trim();
      const snippet = cleaned && cleaned.length >= 3 ? cleaned.slice(0, 60) : match[1];
      results.push({ sourceType: currentType, sourceId: match[1], snippet });
    }
  }

  return results;
}

function extractInsightsSourceIds(text: string): string[] {
  const ids = new Set<string>();
  const regex = /\b([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/gi;
  for (const match of text.matchAll(regex)) {
    if (match[1]) ids.add(match[1]);
  }
  return [...ids];
}

function buildMockPayload(request: LlmStructuredRequest<z.ZodType>): unknown {
  switch (request.schemaName) {
    case 'StructuredJd':
      return {
        schemaVersion: CAREER_AI_SCHEMA_VERSION,
        roleTitle: 'Full-stack TypeScript Engineer',
        seniorityLevel: 'Junior',
        domain: 'Web Platforms',
        hiringStatus: 'ACTIVE',
        targetTimeline: null,
        region: 'Ho Chi Minh City',
        summary: 'Build full-stack web applications using Vue, TypeScript, Node.js, and PostgreSQL.',
        responsibilities: [
          {
            respId: 'RESP-01',
            statement: 'Develop and maintain full-stack web features across frontend and backend APIs.',
            keywords: ['Vue', 'TypeScript', 'Node.js'],
          },
        ],
        requirements: [
          {
            reqId: 'REQ-01',
            category: 'TECHNICAL_SKILL',
            importance: 'MANDATORY',
            originType: 'EXPLICIT',
            statement: 'Experience with Vue and TypeScript',
            keywords: ['Vue', 'TypeScript'],
            anyOfKeywords: [],
            track: null,
            isEntryCondition: false,
          },
          {
            reqId: 'REQ-02',
            category: 'TECHNICAL_SKILL',
            importance: 'MANDATORY',
            originType: 'EXPLICIT',
            statement: 'Backend experience with Node.js and PostgreSQL',
            keywords: ['Node.js', 'PostgreSQL'],
            anyOfKeywords: [],
            track: null,
            isEntryCondition: false,
          },
          {
            reqId: 'REQ-03',
            category: 'PROJECT_EXPERIENCE',
            importance: 'PREFERRED',
            originType: 'EXPLICIT',
            statement: 'Delivered end-to-end production web projects',
            keywords: ['Projects'],
            anyOfKeywords: [],
            track: null,
            isEntryCondition: false,
          },
          {
            reqId: 'REQ-04',
            category: 'APPLICATION_PROCESS',
            importance: 'PREFERRED',
            originType: 'EXPLICIT',
            statement: 'Include links to portfolio or GitHub projects',
            keywords: ['Portfolio'],
            anyOfKeywords: [],
            track: null,
            isEntryCondition: false,
          },
        ],
      };

    case 'LlmCompatibilityAssessment': {
      const skills = extractSkillAnchors(request.userPrompt);
      const entities = extractSectionEntities(request.userPrompt);
      const primaryProof = skills[0] ?? entities[0];
      const secondaryProof = entities.find((e) => e.sourceType === 'PROJECT') ?? skills[1] ?? primaryProof;

      const reqIds: string[] = [];
      for (const m of request.userPrompt.matchAll(/"reqId"\s*:\s*"(REQ-\d+)"/g)) {
        if (m[1] && !reqIds.includes(m[1])) reqIds.push(m[1]);
      }
      if (reqIds.length === 0) {
        reqIds.push('REQ-01', 'REQ-02', 'REQ-03', 'REQ-04');
      }

      const evidenceMap: Array<Record<string, unknown>> = [];
      const evaluations = reqIds.map((reqId, idx) => {
        if (reqId === 'REQ-04') {
          return {
            reqId,
            matchStatus: 'NOT_APPLICABLE',
            evidenceIds: [],
            partialReason: null,
            missingAspect: null,
            gapNote: null,
          };
        }

        const proof = idx % 2 === 0 ? primaryProof : secondaryProof;
        if (!proof || idx === 1) {
          return {
            reqId,
            matchStatus: idx === 1 ? 'PARTIALLY_MATCHED' : 'NOT_EVIDENCED',
            evidenceIds: proof && idx === 1 ? [`EV-0${idx + 1}`] : [],
            partialReason: idx === 1 ? 'Demonstrated core stack in portfolio.' : null,
            missingAspect: idx === 1 ? 'Additional production scale metrics would help.' : null,
            gapNote: idx !== 1 ? 'Add explicit evidence in portfolio.' : null,
          };
        }

        const evidenceId = `EV-0${idx + 1}`;
        evidenceMap.push({
          evidenceId,
          requirementId: reqId,
          sourceType: proof.sourceType,
          sourceId: proof.sourceId,
          quotedSnippet: proof.snippet,
          connectionExplanation: `Portfolio record evidences ${reqId}.`,
        });

        return {
          reqId,
          matchStatus: 'MATCHED',
          evidenceIds: [evidenceId],
          partialReason: null,
          missingAspect: null,
          gapNote: null,
        };
      });

      // Ensure EV-02 exists if idx===1 referenced it
      if (reqIds.includes('REQ-02') && secondaryProof && !evidenceMap.some((e) => e.evidenceId === 'EV-02')) {
        evidenceMap.push({
          evidenceId: 'EV-02',
          requirementId: 'REQ-02',
          sourceType: secondaryProof.sourceType,
          sourceId: secondaryProof.sourceId,
          quotedSnippet: secondaryProof.snippet,
          connectionExplanation: 'Portfolio demonstrates backend delivery.',
        });
      }

      return {
        schemaVersion: CAREER_AI_SCHEMA_VERSION,
        executiveSummary: {
          summary: 'Strong core TypeScript and Vue alignment with clear project proof.',
          verdict: 'Recommended to apply with a tailored CV highlighting recent projects.',
        },
        categoryRationales: [
          { category: 'TECHNICAL_SKILLS', rationale: 'Core TypeScript/Vue skills match the stack.' },
          { category: 'WORK_EXPERIENCE', rationale: 'Relevant engineering delivery.' },
          { category: 'PROJECT_EXPERIENCE', rationale: 'End-to-end projects back technical claims.' },
          { category: 'EDUCATION_CERTIFICATIONS', rationale: 'Relevant academic foundation.' },
          { category: 'LANGUAGE_OTHER', rationale: 'English documentation and technical readiness.' },
        ],
        requirementEvaluations: evaluations,
        experienceGapAnalysis: {
          yearsAssessment: 'Aligned with junior/entry expectations.',
          seniorityAlignment: 'Good fit for Junior Full-stack Engineer.',
          domainGaps: [],
          summary: 'Practical engineering projects support the target role.',
        },
        technicalSkillsGapAnalysis: {
          matched: ['Vue', 'TypeScript'],
          partial: ['PostgreSQL'],
          missing: [],
          overqualified: [],
        },
        projectRelevanceAnalysis: {
          relevantProjects: ['TARA'],
          missingProjectProof: [],
          summary: 'Published projects match the JD web architecture.',
        },
        educationCertificationMatch: {
          status: 'MATCHED',
          details: 'Computer Science / Software background aligns.',
          notes: 'No blockers.',
        },
        languageSoftSkillsAssessment: {
          languageStatus: 'READY',
          softSkillsStatus: 'READY',
          notes: 'Clear technical communication.',
        },
        strengths: evidenceMap[0]
          ? [`[${evidenceMap[0].evidenceId}] Strong full-stack TypeScript & Vue foundation.`]
          : [],
        weaknesses: ['[REQ-02] Expand measurable backend throughput metrics.'],
        improvementRecommendations: ['Highlight database query tuning in project bullets.'],
        skillDevelopmentRoadmap: [
          {
            skill: 'PostgreSQL Query Tuning',
            reason: 'Strengthens REQ-02 production readiness.',
            relatedReqIds: ['REQ-02'],
            priority: 'MEDIUM',
            prerequisiteKnowledge: 'Relational SQL & indexing basics',
            expectedOutcome: 'Explain query plans and optimize composite indexes.',
            learningOrder: 1,
            classification: 'CORE_FOR_JD',
          },
        ],
        applicationRecommendations: {
          shouldApply: 'YES_WITH_TAILORING',
          positioningStrategy: 'Lead with end-to-end TypeScript/Vue delivery.',
          summary: 'Strong match; tailor bullets around backend reliability.',
        },
        evidenceMap,
      };
    }

    case 'LlmTailoredCvDraft': {
      const skills = extractSkillAnchors(request.userPrompt);
      const [background = '', factList = ''] = request.userPrompt.split('CITABLE FACTS');
      const entities = extractSectionEntities(background);
      const firstFactAsBullet = (sourceId: string) => {
        const match = /^ {2}(F\d+)(?: \(measured\))?: (.+)$/m.exec(factList.split(`[id:${sourceId}]`)[1] ?? '');
        return match ? [{ factIds: [match[1]], text: match[2] }] : [];
      };
      return {
        schemaVersion: CAREER_AI_SCHEMA_VERSION,
        headline: null,
        summary: 'Full-stack TypeScript and Vue developer building modular web platforms backed by PostgreSQL.',
        summaryProof: null,
        tailoringNotes: [
          'Highlighted full-stack TypeScript, Vue, and PostgreSQL experience aligned with the target role.',
        ],
        targetedKeywords: ['Vue', 'TypeScript', 'Node.js', 'PostgreSQL'],
        skillIds: skills.map((s) => s.sourceId),
        experiences: entities
          .filter((e) => e.sourceType === 'EXPERIENCE')
          .map((e) => ({
            sourceId: e.sourceId,
            include: true,
            tailoredBullets: firstFactAsBullet(e.sourceId),
          })),
        projects: entities
          .filter((e) => e.sourceType === 'PROJECT')
          .map((e) => ({
            sourceId: e.sourceId,
            include: true,
            tailoredBullets: firstFactAsBullet(e.sourceId),
          })),
        education: entities
          .filter((e) => e.sourceType === 'EDUCATION')
          .map((e) => ({ sourceId: e.sourceId, include: true })),
        certifications: entities
          .filter((e) => e.sourceType === 'CERTIFICATION')
          .map((e) => ({ sourceId: e.sourceId, include: true })),
      };
    }

    case 'LlmPortfolioAssessmentDraft': {
      const ids = extractInsightsSourceIds(request.userPrompt);
      const cite = ids.slice(0, 2);
      return {
        schemaVersion: INSIGHTS_SCHEMA_VERSION,
        recruiterPositioning: {
          inferredRole: 'Full-stack TypeScript Engineer',
          perceivedSeniority: 'Junior',
          confidence: 'HIGH',
          coreDomains: ['Full-stack Web', 'TypeScript & Vue'],
          recruiterSummary30s: 'Cohesive full-stack TypeScript portfolio with verified projects and technical journal.',
          brandConsistencyScore: 84,
          brandConsistencyVerdict: 'Consistent positioning across profile, projects, and journal.',
        },
        pillarAssessments: [
          {
            pillar: 'SKILLS',
            score: 82,
            headline: 'Core stack well evidenced',
            summary: 'Core skills are backed by shipped projects.',
            evidenceIds: cite,
          },
          {
            pillar: 'EXPERIENCE',
            score: 76,
            headline: 'Relevant applied engineering experience',
            summary: 'Published work history demonstrates real delivery.',
            evidenceIds: cite,
          },
          {
            pillar: 'PROJECTS',
            score: 80,
            headline: 'Clear project architecture',
            summary: 'Projects document context and technical stack.',
            evidenceIds: cite,
          },
          {
            pillar: 'CREDENTIALS',
            score: 74,
            headline: 'Solid formal foundation',
            summary: 'Education and active credentials support technical readiness.',
            evidenceIds: cite,
          },
          {
            pillar: 'JOURNAL',
            score: 75,
            headline: 'Thoughtful technical writing',
            summary: 'Published articles reinforce architectural depth.',
            evidenceIds: cite,
          },
        ],
        strengths: [
          {
            title: 'Grounded Full-stack Delivery',
            detail: 'Skills align closely with published projects.',
            evidenceIds: cite,
          },
          {
            title: 'Cohesive Technical Narrative',
            detail: 'Portfolio and journal present a unified engineering identity.',
            evidenceIds: cite,
          },
        ],
        weaknessesAndGaps: [
          {
            title: 'Expand Benchmark Metrics',
            severity: 'MEDIUM',
            detail: 'Adding more quantified before/after metrics will sharpen recruiter impact.',
            evidenceIds: cite,
          },
        ],
        journalThoughtLeadership: {
          summary: 'Published articles reinforce architectural depth.',
          alignmentWithPortfolio: 'Strong alignment with full-stack portfolio themes.',
          suggestedTopics: ['PostgreSQL Indexing Strategies', 'End-to-End Type Safety'],
        },
        priorityActionPlan: [
          {
            priority: 'MEDIUM',
            category: 'PROOF_BUILDING',
            title: 'Add quantified latency and test coverage outcomes',
            rationale: 'Recruiters scan quickly for measurable engineering impact.',
            expectedImpact: 'Boosts credibility in technical screening.',
            targetPath: '/admin/projects',
          },
        ],
      };
    }

    case 'ProfileAiDigestContent': {
      const ids = extractInsightsSourceIds(request.userPrompt);
      return {
        schemaVersion: CAREER_AI_SCHEMA_VERSION,
        bioFacts: ['Full-stack TypeScript engineer focused on Vue, Nuxt, Node.js, and PostgreSQL.'],
        projectDigests: ids.slice(0, 3).map((sourceId) => ({
          sourceId,
          keyFacts: ['Modular full-stack web platform built with TypeScript and PostgreSQL.'],
        })),
        coreDomains: ['Full-stack Web', 'TypeScript'],
      };
    }

    default:
      throw new Error(`MockE2eLlmProvider does not support schemaName "${request.schemaName}"`);
  }
}

export class MockE2eLlmProvider implements LlmProvider {
  public readonly providerName = 'mock-e2e';

  public async generateStructured<TSchema extends z.ZodType>(
    request: LlmStructuredRequest<TSchema>,
  ): Promise<LlmStructuredResult<z.infer<TSchema>>> {
    const raw = buildMockPayload(request);
    const parsed = request.schema.parse(raw);

    return {
      data: parsed,
      usage: {
        provider: this.providerName,
        model: 'mock-e2e-v1',
        promptVersion: request.promptVersion,
        inputTokens: 120,
        outputTokens: 80,
        latencyMs: 12,
        estimatedCostUsd: 0,
      },
    };
  }
}

export const mockE2eLlmProvider = new MockE2eLlmProvider();
