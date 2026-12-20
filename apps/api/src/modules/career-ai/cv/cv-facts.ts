import { formatCompactProfileContext } from '../analysis/profile-prompt-formatter.js';
import type {
  ProfileSnapshot,
  SnapshotExperience,
  SnapshotProject,
} from '../analysis/profile-snapshot.port.js';

/** One statement the owner recorded about their own work. CV bullets must cite these. */
export interface CvFact {
  id: string;
  text: string;
}

const MIN_FACT_CHARS = 25;

function toPlainText(line: string): string {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`]+/g, '')
    .replace(/^\s*(?:[-+•]|\d+[.)])\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** In a solo project every recorded statement is the owner's work; in a team only contributions are. */
export function isSoloProject(project: SnapshotProject): boolean {
  return project.teamSize === null ? project.context === 'PERSONAL' : project.teamSize === 1;
}

function factLines(items: string[]): string[] {
  const seen = new Set<string>();
  return items.map(toPlainText).filter((line) => {
    if (!line || seen.has(line)) return false;
    seen.add(line);
    return true;
  });
}

function experienceFactLines(exp: SnapshotExperience): string[] {
  return factLines([...exp.achievements, exp.summary]);
}

function projectFactLines(project: SnapshotProject): string[] {
  if (!isSoloProject(project)) return factLines(project.contributions);
  const description = project.description
    .split('\n')
    .filter((line) => !/^\s*(?:#|```|\|)/.test(line) && line.trim().length >= MIN_FACT_CHARS);
  return factLines([...project.contributions, project.summary, ...description]);
}

/** A before/after, percentage, or counted result; the model overlooks these without a hint. */
export const MEASURED_RESULT =
  /\d\s?(?:%|ms\b|kb\b|mb\b)|→|\d[\d,]*\+? (?:\w+ ){0,3}(?:tests?|requests?|vus?|users?|pages?|screens?|containers?|errors?)\b/i;

/**
 * Citable facts per entity, numbered within it: models mix up prefixes that span entities. IDs depend
 * only on the snapshot, so they can be rebuilt to check a draft.
 */
export function buildCvFacts(snapshot: ProfileSnapshot): Map<string, CvFact[]> {
  const number = (lines: string[]) => lines.map((text, index) => ({ id: `F${index + 1}`, text }));
  return new Map([
    ...snapshot.experiences.map((exp) => [exp.id, number(experienceFactLines(exp))] as const),
    ...snapshot.projects.map((project) => [project.id, number(projectFactLines(project))] as const),
  ]);
}

/** Profile context for CV writing: background for relevance, then the only facts a bullet may use. */
export function formatCvProfileContext(snapshot: ProfileSnapshot, now?: Date): string {
  const background = formatCompactProfileContext(
    {
      ...snapshot,
      experiences: snapshot.experiences.map((exp) => ({ ...exp, summary: '', achievements: [] })),
      projects: snapshot.projects.map((project) => ({
        ...project,
        description: '',
        contributions: [],
      })),
    },
    null,
    now ? { now } : {},
  );
  const facts = buildCvFacts(snapshot);
  const section = (sourceId: string, title: string, note: string) => [
    `[id:${sourceId}] ${title}${note}`,
    ...(facts.get(sourceId) ?? []).map(
      (fact) => `  ${fact.id}${MEASURED_RESULT.test(fact.text) ? ' (measured)' : ''}: ${fact.text}`,
    ),
  ];
  return [
    background,
    'CITABLE FACTS (the only source for bullets):',
    ...snapshot.experiences.flatMap((exp) =>
      section(exp.id, `${exp.role} @ ${exp.company}`, exp.isCurrent ? '' : ' (ended)'),
    ),
    ...snapshot.projects.flatMap((project) =>
      section(
        project.id,
        project.title,
        isSoloProject(project)
          ? ' (solo work)'
          : ' (TEAM project: these facts are the candidate\'s own part; the rest was built by others)',
      ),
    ),
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Wording checks
// ---------------------------------------------------------------------------

/**
 * Claims that models like to borrow from the JD. Each one needs matching words in the source;
 * numbers and technology names are checked separately.
 */
const CLAIMS: Array<{ claim: RegExp; support: RegExp }> = [
  { claim: /\bmonitor\w*|\bobservab\w*/i, support: /\bmonitor\w*|\bobservab\w*|\balert\w*|\bsentry\b/i },
  { claim: /\bdeploy\w*/i, support: /\bdeploy\w*|\bdeliver\w*|\bci\/cd\b|\bdocker\w*/i },
  { claim: /\binfrastructure\b/i, support: /\binfrastructure\b|\bdocker\w*|\bnginx\b|\bserver\b|\bvm\b/i },
  { claim: /\bcloud\b/i, support: /\bcloud\w*|\bazure\b|\baws\b|\bgcp\b/i },
  { claim: /\bmicroservices?\b/i, support: /\bmicroservices?\b/i },
  { claim: /\bscal(?:ed|able|ability|ing)\b/i, support: /\bscal\w+/i },
  { claim: /\bmigrat\w*/i, support: /\bmigrat\w*|\bre-architect\w*/i },
  { claim: /\bmentor\w*/i, support: /\bmentor\w*/i },
  { claim: /\bled\b|\bleading\b/i, support: /\bled\b|\blead\w*/i },
  { claim: /\barchitect(?:ed|ing)\b/i, support: /\b(?:re-)?architect\w*|\bdesign\w*/i },
  { claim: /\bend[- ]to[- ]end\b/i, support: /\bend[- ]to[- ]end\b|\be2e\b/i },
  { claim: /\bincident\w*|\btroubleshoot\w*/i, support: /\bincident\w*|\btroubleshoot\w*|\bdebug\w*|\bresolv\w*/i },
  { claim: /\benterprise\b/i, support: /\benterprise\b/i },
  { claim: /\bhigh[- ]availability\b|\buptime\b/i, support: /\bavailability\b|\buptime\b/i },
];

export function hasUnsupportedClaim(text: string, sourceText: string): boolean {
  return CLAIMS.some(({ claim, support }) => claim.test(text) && !support.test(sourceText));
}

const CLICHES =
  /\b(?:eager(?:ly)? to|passionate|passion for|hard[- ]?working|highly motivated|self[- ]motivated|team player|results[- ](?:driven|oriented)|detail[- ]oriented|proven track record|fast learner|quick learner|seeking (?:an?|to)|looking (?:for|to)|leverag(?:e|ing)|utili[sz](?:e|ing) my|cutting[- ]edge|dynamic (?:team|environment)|foundational (?:technical )?skills|strong foundation|demonstrated (?:strong|ability|capabilit\w+|expertise)|comprehensive project|proven (?:ability|delivery|expertise|experience))\b/i;

export function hasCliche(text: string): boolean {
  return CLICHES.test(text);
}

export function splitSentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+(?=\p{Lu})/u).filter((sentence) => sentence.trim().length > 0);
}
