import type {
  CompatibilityAnalysisDto,
  CvContent,
  JobDescriptionDto,
  PortfolioAssessmentAiReport,
  PortfolioInsightsDeterministic,
  ProfileContextMode,
} from '@tara/contracts';
import { serializeCvEditableYaml } from './cv-yaml-roundtrip';

export type JdExportMode = 'normalized' | 'structured' | 'both';
export type CvExportFormatMode = 'markdown' | 'yaml';

export type ExternalAiPresetId =
  | 'second-opinion'
  | 'cv-rewrite'
  | 'cv-yaml-roundtrip'
  | 'mock-interview'
  | 'portfolio-audit'
  | 'context-only';

export interface ContextAvailability {
  hasProfile: boolean;
  hasJd: boolean;
  hasAnalysis: boolean;
  hasCv: boolean;
  hasInsights: boolean;
}

export interface ExternalAiPresetDefinition {
  id: ExternalAiPresetId;
  label: string;
  shortDescription: string;
  prompt: string;
  defaults: {
    includeProfile: boolean;
    profileMode: ProfileContextMode;
    includeJd: boolean;
    jdMode: JdExportMode;
    includeAnalysis: boolean;
    includeCv: boolean;
    cvMode: CvExportFormatMode;
    includeInsights: boolean;
  };
}

export interface ExternalAiBundleInput {
  prompt: string;
  profileMarkdown?: string | null;
  jdMarkdown?: string | null;
  analysisMarkdown?: string | null;
  cvText?: string | null;
  cvMode?: CvExportFormatMode;
  insightsMarkdown?: string | null;
}

export interface ExternalAiBundleResult {
  text: string;
  estimatedTokens: number;
  includedSections: string[];
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function inline(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function formatJdForExternalAi(
  jd: JobDescriptionDto,
  mode: JdExportMode,
  options?: { redactPii?: boolean },
): string {
  const redactPii = options?.redactPii ?? false;
  const blocks: string[] = ['## Job Description'];

  const headerLines = [
    jd.title ? `- **Role:** ${jd.title}` : null,
    jd.company ? `- **Company:** ${jd.company}` : null,
    jd.location ? `- **Location:** ${jd.location}` : null,
    jd.employmentType ? `- **Employment Type:** ${jd.employmentType.replace(/_/g, ' ')}` : null,
    !redactPii && jd.sourceUrl ? `- **Source URL:** ${jd.sourceUrl}` : null,
  ].filter((line): line is string => line !== null);

  if (headerLines.length > 0) {
    blocks.push(headerLines.join('\n'));
  }

  const structured = jd.structuredRequirementsJson;
  const effectiveMode: JdExportMode =
    !structured && mode === 'structured' ? 'normalized' : mode;

  if (structured && (effectiveMode === 'structured' || effectiveMode === 'both')) {
    const metaParts = [
      structured.roleTitle ? `Role: ${structured.roleTitle}` : null,
      structured.seniorityLevel ? `Seniority: ${structured.seniorityLevel}` : null,
      structured.domain ? `Domain: ${structured.domain}` : null,
      `Hiring Status: ${structured.hiringStatus}`,
      structured.targetTimeline ? `Timeline: ${structured.targetTimeline}` : null,
      structured.region ? `Region: ${structured.region}` : null,
    ].filter((part): part is string => part !== null);

    const structuredLines = [
      '### Structured JD Extraction',
      metaParts.length > 0 ? metaParts.join(' | ') : '',
      `Summary: ${structured.summary}`,
    ].filter(Boolean);

    if (structured.responsibilities.length > 0) {
      structuredLines.push('', '#### Responsibilities');
      for (const resp of structured.responsibilities) {
        const kw = resp.keywords.length > 0 ? ` [keywords: ${resp.keywords.join(', ')}]` : '';
        structuredLines.push(`- **${resp.respId}:** ${resp.statement}${kw}`);
      }
    }

    if (structured.requirements.length > 0) {
      structuredLines.push('', '#### Requirements');
      for (const req of structured.requirements) {
        const kw = req.keywords.length > 0 ? ` [keywords: ${req.keywords.join(', ')}]` : '';
        structuredLines.push(
          `- **${req.reqId}** (${req.importance}, ${req.category}, ${req.originType}): ${req.statement}${kw}`,
        );
      }
    }

    blocks.push(structuredLines.join('\n'));
  }

  if (effectiveMode === 'normalized' || effectiveMode === 'both') {
    const normalized = jd.normalizedText.trim();
    if (normalized) {
      blocks.push(`### Raw / Normalized JD Text\n${normalized}`);
    }
  }

  return blocks.join('\n\n');
}

export function formatCompatibilityAnalysisForExternalAi(
  analysis: CompatibilityAnalysisDto,
): string {
  const report = analysis.reportJson;
  const blocks: string[] = [];

  const metaParts = [
    `Overall Score: ${analysis.overallScore}/100`,
    `Confidence: ${analysis.confidenceLevel}`,
    `Provider: ${analysis.provider}/${analysis.model}`,
    analysis.scoringEngineVersion ? `Engine: v${analysis.scoringEngineVersion}` : null,
    analysis.runNumber ? `Run #${analysis.runNumber}` : null,
  ].filter((part): part is string => part !== null);

  blocks.push(
    [
      '## TARA Compatibility Analysis',
      metaParts.join(' | '),
      `**Verdict:** ${report.applicationRecommendations.shouldApply} — ${report.executiveSummary.verdict}`,
      `**Executive Summary:** ${report.executiveSummary.summary}`,
      `**Score Explanation:** ${report.overallScore.explanation}`,
    ].join('\n'),
  );

  if (report.scoringMeta?.verdictAdjustmentReason) {
    blocks.push(`> **Guardrail Note:** ${report.scoringMeta.verdictAdjustmentReason}`);
  }
  if (report.scoringMeta?.scoreCapReason) {
    blocks.push(`> **Score Cap Note:** ${report.scoringMeta.scoreCapReason}`);
  }

  if (report.categoryScores.length > 0) {
    const lines = ['### Category Breakdown'];
    for (const cat of report.categoryScores) {
      const weightPct = Math.round(cat.weightEffective * 100);
      lines.push(
        `- **${cat.category}** (${cat.status}, weight ${weightPct}%): **${cat.score}/100** — ${cat.rationale}`,
      );
    }
    blocks.push(lines.join('\n'));
  }

  const evidenceById = new Map(
    report.evidenceMap.map((ev) => [ev.evidenceId, ev]),
  );

  if (report.requirementResults && report.requirementResults.length > 0) {
    const lines = ['### Requirement-by-Requirement Evaluation'];
    for (const req of report.requirementResults) {
      const notes: string[] = [];
      if (req.statusSource !== 'MODEL') notes.push(`source: ${req.statusSource}`);
      if (req.partialReason) notes.push(`partial: ${req.partialReason}`);
      if (req.missingAspect) notes.push(`missing: ${req.missingAspect}`);
      if (req.gapNote) notes.push(`gap: ${req.gapNote}`);

      const evidenceQuotes = req.evidenceIds
        .map((id) => evidenceById.get(id))
        .filter((ev): ev is NonNullable<typeof ev> => ev !== undefined)
        .slice(0, 2)
        .map((ev) => `${ev.sourceType}: "${inline(ev.quotedSnippet)}"`);

      const suffix = notes.length > 0 ? ` — ${notes.join('; ')}` : '';
      const evSuffix =
        evidenceQuotes.length > 0 ? `\n  - Evidence: ${evidenceQuotes.join(' | ')}` : '';
      lines.push(
        `- **${req.reqId}** [${req.matchStatus}] (${req.importance}, ${req.category}): ${req.statement}${suffix}${evSuffix}`,
      );
    }
    blocks.push(lines.join('\n'));
  } else {
    const legacyLines = ['### Requirement Summary'];
    for (const m of report.matchedRequirements) {
      legacyLines.push(`- **${m.reqId}** [MATCHED]: ${m.statement}`);
    }
    for (const p of report.partialMatches) {
      legacyLines.push(
        `- **${p.reqId}** [PARTIAL]: ${p.statement}${p.missingAspect ? ` (missing: ${p.missingAspect})` : ''}`,
      );
    }
    for (const miss of report.missingRequirements) {
      legacyLines.push(
        `- **${miss.reqId}** [${miss.matchStatus}] (${miss.importance}): ${miss.statement}${miss.gapNote ? ` — ${miss.gapNote}` : ''}`,
      );
    }
    blocks.push(legacyLines.join('\n'));
  }

  const gapLines = [
    '### Gap Analysis',
    `- **Experience:** ${report.experienceGapAnalysis.yearsAssessment} | ${report.experienceGapAnalysis.seniorityAlignment}. ${report.experienceGapAnalysis.summary}`,
    report.experienceGapAnalysis.domainGaps.length > 0
      ? `- **Domain Gaps:** ${report.experienceGapAnalysis.domainGaps.join(', ')}`
      : null,
    `- **Technical Skills:** Matched [${report.technicalSkillsGapAnalysis.matched.join(', ') || 'none'}] | Partial [${report.technicalSkillsGapAnalysis.partial.join(', ') || 'none'}] | Missing [${report.technicalSkillsGapAnalysis.missing.join(', ') || 'none'}]`,
    `- **Project Relevance:** ${report.projectRelevanceAnalysis.summary}`,
    `- **Education & Certs (${report.educationCertificationMatch.status}):** ${report.educationCertificationMatch.details}`,
    `- **Languages & Soft Skills:** ${report.languageSoftSkillsAssessment.languageStatus}; ${report.languageSoftSkillsAssessment.softSkillsStatus}`,
  ].filter((line): line is string => line !== null);
  blocks.push(gapLines.join('\n'));

  if (report.strengths.length > 0 || report.weaknesses.length > 0) {
    const swLines = ['### Strengths & Weaknesses'];
    if (report.strengths.length > 0) {
      swLines.push('**Strengths:**');
      report.strengths.forEach((s) => swLines.push(`- ${s}`));
    }
    if (report.weaknesses.length > 0) {
      swLines.push('**Weaknesses:**');
      report.weaknesses.forEach((w) => swLines.push(`- ${w}`));
    }
    blocks.push(swLines.join('\n'));
  }

  if (report.improvementRecommendations.length > 0 || report.skillDevelopmentRoadmap.length > 0) {
    const recLines = ['### Recommendations & Skill Roadmap'];
    for (const rec of report.improvementRecommendations) {
      recLines.push(`- ${rec}`);
    }
    for (const step of report.skillDevelopmentRoadmap) {
      recLines.push(
        `- **#${step.learningOrder} ${step.skill}** (${step.priority}, ${step.classification}): ${step.reason} → Expected: ${step.expectedOutcome}`,
      );
    }
    blocks.push(recLines.join('\n'));
  }

  blocks.push(
    `### Application Strategy\n- **Positioning:** ${report.applicationRecommendations.positioningStrategy}\n- **Summary:** ${report.applicationRecommendations.summary}`,
  );

  if (report.insufficientDataWarnings.warnings.length > 0) {
    blocks.push(
      `### Data Warnings\n${report.insufficientDataWarnings.warnings.map((w) => `- ${w}`).join('\n')}`,
    );
  }

  return blocks.join('\n\n');
}

export function formatCvForExternalAi(
  content: CvContent,
  options?: { redactPii?: boolean },
): string {
  const redactPii = options?.redactPii ?? false;
  const blocks: string[] = [];

  const header = content.header;
  const contactLine = redactPii
    ? header.location
      ? inline(header.location)
      : ''
    : [
        header.email ? inline(header.email) : '',
        header.location ? inline(header.location) : '',
        ...header.links.map((link) => `[${inline(link.label)}](${inline(link.url)})`),
      ]
        .filter((part) => part.length > 0)
        .join(' · ');

  blocks.push(
    [`# ${inline(header.fullName)}`, `**${inline(header.headline)}**`, contactLine]
      .filter((line) => line.length > 0)
      .join('\n\n'),
  );

  if (content.summary.trim()) {
    blocks.push(`## Summary\n\n${inline(content.summary)}`);
  }

  const skillLines = content.skills
    .filter((group) => group.items.length > 0)
    .map(
      (group) =>
        `- **${inline(group.category)}:** ${group.items.map((item) => inline(item.name)).join(', ')}`,
    );
  if (skillLines.length > 0) {
    blocks.push(`## Skills\n\n${skillLines.join('\n')}`);
  }

  const experiences = content.experiences.filter((item) => item.included);
  if (experiences.length > 0) {
    const entries = experiences.map((exp) =>
      [
        `### ${inline(exp.role)} — ${inline(exp.company)}`,
        `*${[exp.period, exp.location].filter(Boolean).map((v) => inline(v!)).join(' · ')}*`,
        ...exp.tailoredBullets.map((b) => `- ${inline(b)}`),
      ].join('\n'),
    );
    blocks.push(`## Experience\n\n${entries.join('\n\n')}`);
  }

  const projects = content.projects.filter((item) => item.included);
  if (projects.length > 0) {
    const entries = projects.map((project) => {
      const meta = [
        project.techStack.length > 0
          ? `Tech: ${project.techStack.map((t) => inline(t)).join(', ')}`
          : null,
        !redactPii ? project.url : null,
      ]
        .filter(Boolean)
        .join(' · ');
      return [
        `### ${[project.title, project.role].filter(Boolean).map((v) => inline(v!)).join(' — ')}`,
        meta ? `*${meta}*` : '',
        ...project.tailoredBullets.map((b) => `- ${inline(b)}`),
      ]
        .filter((line) => line.length > 0)
        .join('\n');
    });
    blocks.push(`## Projects\n\n${entries.join('\n\n')}`);
  }

  const education = content.education.filter((item) => item.included);
  if (education.length > 0) {
    const entries = education.map((edu) =>
      [
        `### ${[edu.degree, edu.fieldOfStudy].filter(Boolean).map((v) => inline(v!)).join(', ')} — ${inline(edu.institution)}`,
        `*${inline(edu.period)}*`,
        ...edu.highlights.map((h) => `- ${inline(h)}`),
      ].join('\n'),
    );
    blocks.push(`## Education\n\n${entries.join('\n\n')}`);
  }

  const certifications = content.certifications.filter((item) => item.included);
  if (certifications.length > 0) {
    const lines = certifications.map(
      (cert) => `- **${inline(cert.name)}** — ${inline(cert.issuer)} (${inline(cert.date)})`,
    );
    blocks.push(`## Certifications\n\n${lines.join('\n')}`);
  }

  if (content.languages.length > 0) {
    const lines = content.languages.map((lang) =>
      lang.level ? `- ${inline(lang.name)} — ${inline(lang.level)}` : `- ${inline(lang.name)}`,
    );
    blocks.push(`## Languages\n\n${lines.join('\n')}`);
  }

  return blocks.join('\n\n');
}

export function formatInsightsForExternalAi(
  deterministic: PortfolioInsightsDeterministic,
  aiReport: PortfolioAssessmentAiReport | null,
  meta?: {
    overallScore?: number | null;
    provider?: string | null;
    model?: string | null;
  } | null,
): string {
  const blocks: string[] = [];
  const overall = meta?.overallScore ?? deterministic.completenessScore;

  const headerLines = [
    '## Portfolio & Journal Insights Report',
    [
      `Overall Readiness: ${overall}/100`,
      `Deterministic Completeness (40%): ${deterministic.completenessScore}/100`,
      aiReport ? `AI Readiness (60%): ${aiReport.aiReadinessScore}/100` : 'AI Report: Not generated yet',
      meta?.provider ? `Provider: ${meta.provider}/${meta.model ?? ''}` : null,
    ]
      .filter(Boolean)
      .join(' | '),
    `Inventory: ${deterministic.inventory.skills} skills (${deterministic.inventory.coreStack} core stack), ${deterministic.inventory.experiences} experiences, ${deterministic.inventory.projects} projects, ${deterministic.inventory.education} education, ${deterministic.inventory.certifications} certifications, ${deterministic.inventory.journalPosts} journal posts.`,
  ];
  blocks.push(headerLines.join('\n'));

  const cb = deterministic.completenessBreakdown;
  blocks.push(
    [
      '### Deterministic Completeness Breakdown',
      `- Profile: ${cb.profile.score}/${cb.profile.maxScore}`,
      `- Skills: ${cb.skills.score}/${cb.skills.maxScore} (Evidence coverage: ${deterministic.skillMatrix.evidenceCoveragePercent}%)`,
      `- Experience & Projects: ${cb.experienceProjects.score}/${cb.experienceProjects.maxScore} (${deterministic.experienceDepth.totalRoles} roles, ${deterministic.experienceDepth.totalExperienceMonths} mo, quantified achievements: ${deterministic.experienceDepth.quantifiedRatioPercent}%; ${deterministic.projectDepth.detailedCaseStudyCount} detailed case studies)`,
      `- Credentials: ${cb.credentials.score}/${cb.credentials.maxScore} (valid certs: ${deterministic.credentialsHealth.validCerts}, expiring soon: ${deterministic.credentialsHealth.expiringSoonCerts}, expired: ${deterministic.credentialsHealth.expiredCerts})`,
      `- Journal: ${cb.journal.score}/${cb.journal.maxScore} (${deterministic.journalMetrics.totalPosts} posts, ${deterministic.journalMetrics.totalReadingMinutes} total min read)`,
    ].join('\n'),
  );

  if (
    deterministic.skillMatrix.unprovenSkills.length > 0 ||
    deterministic.skillMatrix.unlistedTech.length > 0
  ) {
    const matrixLines = ['### Skill Evidence Signals'];
    if (deterministic.skillMatrix.unprovenSkills.length > 0) {
      matrixLines.push(
        `- **Unproven Skills (listed without Project/Experience proof):** ${deterministic.skillMatrix.unprovenSkills.map((s) => `${s.name} (${s.proficiency})`).join(', ')}`,
      );
    }
    if (deterministic.skillMatrix.unlistedTech.length > 0) {
      matrixLines.push(
        `- **Unlisted Tech (used in Projects/Experiences but missing from Skills):** ${deterministic.skillMatrix.unlistedTech.map((t) => `${t.name} (×${t.count})`).join(', ')}`,
      );
    }
    blocks.push(matrixLines.join('\n'));
  }

  if (deterministic.auditChecklist.length > 0) {
    const auditLines = ['### Automated Audit Checklist'];
    for (const item of deterministic.auditChecklist) {
      auditLines.push(`- [${item.severity}] **${item.area} — ${item.title}:** ${item.detail}`);
    }
    blocks.push(auditLines.join('\n'));
  }

  if (deterministic.careerAiCrossSignals.analyzedJdCount > 0) {
    const cs = deterministic.careerAiCrossSignals;
    const gapText =
      cs.topRecurringGaps.length > 0
        ? cs.topRecurringGaps.map((g) => `${g.label} (×${g.count})`).join(', ')
        : 'none';
    blocks.push(
      `### Career AI Cross-Signals\n- Analyzed JDs: ${cs.analyzedJdCount} | Avg Score: ${cs.averageJdScore ?? 'N/A'}/100\n- Top Recurring Gaps: ${gapText}`,
    );
  }

  if (aiReport) {
    const pos = aiReport.recruiterPositioning;
    blocks.push(
      [
        '### AI Recruiter Positioning',
        `- **Inferred Role & Seniority:** ${pos.inferredRole} (${pos.perceivedSeniority}, confidence: ${pos.confidence})`,
        `- **Core Domains:** ${pos.coreDomains.join(', ')}`,
        `- **30-Second Recruiter Summary:** ${pos.recruiterSummary30s}`,
        `- **Brand Consistency (${pos.brandConsistencyScore}/100):** ${pos.brandConsistencyVerdict}`,
      ].join('\n'),
    );

    if (aiReport.pillarAssessments.length > 0) {
      const pillarLines = ['### AI Pillar Assessments'];
      for (const pillar of aiReport.pillarAssessments) {
        pillarLines.push(
          `- **${pillar.pillar}** (${pillar.score}/100) — *${pillar.headline}*: ${pillar.summary}`,
        );
      }
      blocks.push(pillarLines.join('\n'));
    }

    if (aiReport.strengths.length > 0 || aiReport.weaknessesAndGaps.length > 0) {
      const swLines = ['### AI Strengths & Gaps'];
      for (const s of aiReport.strengths) {
        swLines.push(`- **Strength — ${s.title}:** ${s.detail}`);
      }
      for (const w of aiReport.weaknessesAndGaps) {
        swLines.push(`- **Gap [${w.severity}] — ${w.title}:** ${w.detail}`);
      }
      blocks.push(swLines.join('\n'));
    }

    blocks.push(
      [
        `### Journal Thought Leadership (${aiReport.journalThoughtLeadership.score}/100)`,
        `- **Summary:** ${aiReport.journalThoughtLeadership.summary}`,
        `- **Portfolio Alignment:** ${aiReport.journalThoughtLeadership.alignmentWithPortfolio}`,
        aiReport.journalThoughtLeadership.suggestedTopics.length > 0
          ? `- **Suggested Topics:** ${aiReport.journalThoughtLeadership.suggestedTopics.join(' | ')}`
          : null,
      ]
        .filter(Boolean)
        .join('\n'),
    );

    if (aiReport.priorityActionPlan.length > 0) {
      const planLines = ['### Priority Action Plan'];
      for (const act of aiReport.priorityActionPlan) {
        planLines.push(
          `- **[${act.priority}] (${act.category}) ${act.title}:** ${act.rationale} — *Impact:* ${act.expectedImpact}`,
        );
      }
      blocks.push(planLines.join('\n'));
    }
  }

  return blocks.join('\n\n');
}

export function getAvailablePresets(
  availability: ContextAvailability,
): ExternalAiPresetDefinition[] {
  const presets: ExternalAiPresetDefinition[] = [];

  if (availability.hasJd && availability.hasAnalysis) {
    presets.push({
      id: 'second-opinion',
      label: 'Second Opinion',
      shortDescription: 'Challenge TARA’s score, evidence mapping, and missed signals.',
      prompt: [
        'Act as a skeptical Senior Technical Recruiter and Hiring Manager.',
        'Audit <tara_analysis> strictly against the factual evidence in <profile> and the requirements in <jd>.',
        'Ground rules: Never fabricate skills, metrics, or experiences not present in <profile>.',
        'Deliverables:',
        '1. Where TARA was too strict, too generous, or missed valid evidence in <profile>.',
        '2. Whether the verdict and overall fit make sense for real-world screening.',
        '3. The top 3 highest-leverage improvements (CV framing or missing proof) before applying.',
      ].join('\n'),
      defaults: {
        includeProfile: true,
        profileMode: 'full',
        includeJd: true,
        jdMode: 'structured',
        includeAnalysis: true,
        includeCv: availability.hasCv,
        cvMode: 'markdown',
        includeInsights: false,
      },
    });
  }

  if (availability.hasCv) {
    presets.push({
      id: 'cv-rewrite',
      label: 'CV Coach / Rewrite',
      shortDescription: 'Sharpen summary & bullets for ATS and recruiters without hallucinating.',
      prompt: [
        'Act as an expert Technical CV Strategist & ATS Reviewer.',
        'Review <current_cv> against <jd> and <profile> (and <tara_analysis> if present).',
        'Ground rules: Only use real employers, roles, dates, skills, and achievements documented in <profile>. Never invent numbers or claims.',
        'Deliverables:',
        '1. Specific critique of weak or generic bullets.',
        '2. Rewritten Summary and high-impact tailored bullets aligned with JD keywords.',
        '3. Suggestions for which items to emphasize or trim to keep the CV sharp.',
      ].join('\n'),
      defaults: {
        includeProfile: true,
        profileMode: 'full',
        includeJd: availability.hasJd,
        jdMode: 'structured',
        includeAnalysis: availability.hasAnalysis,
        includeCv: true,
        cvMode: 'markdown',
        includeInsights: false,
      },
    });

    presets.push({
      id: 'cv-yaml-roundtrip',
      label: 'CV YAML (Paste Back)',
      shortDescription: 'Ask external AI to output strict YAML ready for Paste YAML import.',
      prompt: [
        'Optimize my tailored CV for <jd> using only facts present in <profile> and <current_cv_yaml>.',
        'STRICT OUTPUT RULE: Return ONLY a single ```yaml code block matching the exact structure and keys of <current_cv_yaml>.',
        'Constraints:',
        '- Keep every `key` (exp-1, proj-1, edu-1, cert-1) unchanged.',
        '- Do NOT add new fields (no company, period, email, url, or sourceId).',
        '- Under `skills`, only include skill names that already exist in <profile>.',
        '- Only edit `headline`, `summary`, `skills` grouping/selection, `included`, `tailoredBullets`, `highlights`, and `languages`.',
        '- Never fabricate metrics, tools, or responsibilities.',
      ].join('\n'),
      defaults: {
        includeProfile: true,
        profileMode: 'full',
        includeJd: availability.hasJd,
        jdMode: 'structured',
        includeAnalysis: availability.hasAnalysis,
        includeCv: true,
        cvMode: 'yaml',
        includeInsights: false,
      },
    });
  }

  if (availability.hasJd) {
    presets.push({
      id: 'mock-interview',
      label: 'Mock Interview',
      shortDescription: 'Interactive technical & behavioral interview probing your weak spots.',
      prompt: [
        'Act as the Senior Hiring Lead interviewing me for the role in <jd>.',
        'Use <profile> as my real background and focus especially on partial/missing requirements in <tara_analysis> (if included).',
        'Interview format:',
        '- Ask ONE realistic, probing question at a time and wait for my answer.',
        '- After each answer, give brief blunt feedback (what landed, what was vague, how to make it stronger) before asking the next question.',
        '- Cover system design, hands-on project deep dives from my portfolio, and gap mitigation.',
      ].join('\n'),
      defaults: {
        includeProfile: true,
        profileMode: 'digest',
        includeJd: true,
        jdMode: 'structured',
        includeAnalysis: availability.hasAnalysis,
        includeCv: false,
        cvMode: 'markdown',
        includeInsights: false,
      },
    });
  }

  if (availability.hasInsights) {
    presets.push({
      id: 'portfolio-audit',
      label: 'Portfolio Audit',
      shortDescription: 'Get strategic advice on projects, unproven skills, and journal impact.',
      prompt: [
        'Act as a Staff Engineer & International Tech Recruiter.',
        'Critique <portfolio_insights> alongside <profile>.',
        'Deliverables:',
        '1. Blind spots or overly optimistic/pessimistic conclusions in TARA’s assessment.',
        '2. The 3 highest-ROI improvements to my projects, skill proof, or journal articles over the next 30 days.',
        '3. Concrete positioning advice for international remote / product engineering roles.',
      ].join('\n'),
      defaults: {
        includeProfile: true,
        profileMode: 'full',
        includeJd: false,
        jdMode: 'structured',
        includeAnalysis: false,
        includeCv: false,
        cvMode: 'markdown',
        includeInsights: true,
      },
    });
  }

  presets.push({
    id: 'context-only',
    label: 'Context Only',
    shortDescription: 'Clean structured blocks with no prompt so you can ask anything.',
    prompt: '',
    defaults: {
      includeProfile: availability.hasProfile,
      profileMode: 'digest',
      includeJd: availability.hasJd,
      jdMode: 'structured',
      includeAnalysis: availability.hasAnalysis,
      includeCv: availability.hasCv,
      cvMode: 'markdown',
      includeInsights: availability.hasInsights,
    },
  });

  return presets;
}

export function assembleExternalAiBundle(
  input: ExternalAiBundleInput,
): ExternalAiBundleResult {
  const sections: string[] = [];
  const includedSections: string[] = [];

  const trimmedPrompt = input.prompt.trim();
  if (trimmedPrompt) {
    sections.push(`<instructions>\n${trimmedPrompt}\n</instructions>`);
    includedSections.push('Instructions');
  }

  if (input.profileMarkdown?.trim()) {
    sections.push(`<profile>\n${input.profileMarkdown.trim()}\n</profile>`);
    includedSections.push('Profile');
  }

  if (input.jdMarkdown?.trim()) {
    sections.push(`<jd>\n${input.jdMarkdown.trim()}\n</jd>`);
    includedSections.push('JD');
  }

  if (input.analysisMarkdown?.trim()) {
    sections.push(`<tara_analysis>\n${input.analysisMarkdown.trim()}\n</tara_analysis>`);
    includedSections.push('Analysis');
  }

  if (input.cvText?.trim()) {
    const tag = input.cvMode === 'yaml' ? 'current_cv_yaml' : 'current_cv';
    sections.push(`<${tag}>\n${input.cvText.trim()}\n</${tag}>`);
    includedSections.push(input.cvMode === 'yaml' ? 'CV (YAML)' : 'CV (Markdown)');
  }

  if (input.insightsMarkdown?.trim()) {
    sections.push(`<portfolio_insights>\n${input.insightsMarkdown.trim()}\n</portfolio_insights>`);
    includedSections.push('Insights');
  }

  const text = sections.join('\n\n');
  return {
    text,
    estimatedTokens: estimateTokens(text),
    includedSections,
  };
}
