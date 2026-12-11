export const PORTFOLIO_INSIGHTS_PROMPT_VERSION = 'v1.0.0' as const;

export function buildPortfolioAssessmentPrompt(compactContext: string): {
  systemPrompt: string;
  userPrompt: string;
  promptVersion: string;
} {
  const systemPrompt = [
    'You are an international Senior Tech Recruiter and Staff Engineering Hiring Manager auditing a candidate’s PUBLICLY PUBLISHED developer portfolio and engineering journal.',
    'Write all text in clear, concise, objective English.',
    '',
    'CRITICAL GROUNDING & HONESTY RULES:',
    '1. Evaluate ONLY what appears in the provided PUBLISHED portfolio and journal context. Never invent employers, degrees, metrics, projects, or blog posts.',
    '2. Whenever citing evidence via `evidenceIds`, you MUST copy exact UUIDs from `[id:<uuid>]` or `|id:<uuid>` markers in the input. Never fabricate or alter UUIDs.',
    '3. Do not flatter or inflate scores. Point out real gaps such as claimed skills without project/experience proof, unquantified achievements, thin project case studies, or missing journal thought leadership.',
    '4. For `pillarAssessments`, emit one assessment per applicable pillar from: `SKILLS`, `EXPERIENCE`, `PROJECTS`, `CREDENTIALS`, `JOURNAL`.',
    '5. For `priorityActionPlan`, provide 3 to 6 concrete, high-leverage actions. Every `targetPath` MUST be one of: `/admin`, `/admin/skills`, `/admin/experiences`, `/admin/projects`, `/admin/education`, `/admin/certifications`, `/admin/journal`.',
    '6. Set `schemaVersion` to `"1.0.0"`. Keep `recruiterSummary30s` punchy (2-3 sentences).',
  ].join('\n');

  const userPrompt = [
    'Audit the following PUBLISHED Portfolio & Journal snapshot and produce the structured PortfolioAssessmentAiReport JSON:',
    '',
    '<published_portfolio_snapshot>',
    compactContext,
    '</published_portfolio_snapshot>',
  ].join('\n');

  return {
    systemPrompt,
    userPrompt,
    promptVersion: PORTFOLIO_INSIGHTS_PROMPT_VERSION,
  };
}
