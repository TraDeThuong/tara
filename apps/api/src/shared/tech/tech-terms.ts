/**
 * Deterministic technology vocabulary shared by Career AI and Insights.
 *
 * - `normalizeTechToken` collapses spelling variants ("Node.js" / "NodeJS" / "node").
 * - `expandTechTerms` adds the broader concepts a concrete technology proves
 *   ("PostgreSQL" proves "SQL" and "databases", never the other way round).
 * - `extractKnownTech` finds known technologies inside free prose.
 */
const TECH_ALIAS_MAP: Record<string, string> = {
  js: 'javascript',
  es6: 'javascript',
  ts: 'typescript',
  'node.js': 'nodejs',
  node: 'nodejs',
  'react.js': 'react',
  reactjs: 'react',
  'next.js': 'nextjs',
  next: 'nextjs',
  'vue.js': 'vue',
  vuejs: 'vue',
  'vue 3': 'vue',
  'nuxt.js': 'nuxt',
  nuxtjs: 'nuxt',
  'nuxt 4': 'nuxt',
  'nuxt 3': 'nuxt',
  'express.js': 'express',
  expressjs: 'express',
  'nest.js': 'nestjs',
  nest: 'nestjs',
  postgres: 'postgresql',
  psql: 'postgresql',
  'prisma orm': 'prisma',
  tailwind: 'tailwindcss',
  'tailwind css': 'tailwindcss',
  'tailwindcss v4': 'tailwindcss',
  'tailwind css v4': 'tailwindcss',
  'docker-compose': 'docker compose',
  k8s: 'kubernetes',
  golang: 'go',
  'c#': 'csharp',
  '.net': 'dotnet',
  'asp.net': 'dotnet',
  'spring boot': 'springboot',
  'aws s3': 'aws',
  'amazon web services': 'aws',
  'google cloud': 'gcp',
  'google cloud platform': 'gcp',
  'microsoft azure': 'azure',
  'google gemini': 'gemini',
  'gemini api': 'gemini',
  'openai api': 'openai',
  rest: 'rest',
  restful: 'rest',
  'rest api': 'rest',
  'rest apis': 'rest',
  'restful api': 'rest',
  'restful apis': 'rest',
  'rest api design': 'rest',
  api: 'api',
  apis: 'api',
  html5: 'html',
  css3: 'css',
  oop: 'oop',
  'object-oriented programming': 'oop',
  'object oriented programming': 'oop',
  'data structure': 'data structures',
  algorithm: 'algorithms',
  database: 'databases',
  'relational database': 'databases',
  'relational databases': 'databases',
  'sql database': 'databases',
  'sql databases': 'databases',
  'database basics': 'databases',
  test: 'testing',
  tests: 'testing',
  'unit test': 'testing',
  'unit tests': 'testing',
  'unit testing': 'testing',
  'automated testing': 'testing',
  'ci cd': 'ci/cd',
  cicd: 'ci/cd',
  'continuous integration': 'ci/cd',
  'ci/cd pipelines': 'ci/cd',
  'cloud computing': 'cloud',
  'cloud platforms': 'cloud',
  'cloud services': 'cloud',
  'version control': 'git',
  'frontend frameworks': 'frontend framework',
  'responsive web design': 'responsive design',
  'ui/ux design': 'ui/ux',
  'ai tool': 'ai tools',
  'large language models': 'llm',
  llms: 'llm',
  'sequence diagram': 'diagrams',
  'sequence diagrams': 'diagrams',
  'system diagrams': 'diagrams',
  swagger: 'openapi',
  websockets: 'websocket',
};

/** Concrete technology → broader concepts it demonstrates (closed transitively). */
const TECH_IMPLIES: Record<string, string[]> = {
  postgresql: ['sql', 'databases'],
  mysql: ['sql', 'databases'],
  mariadb: ['sql', 'databases'],
  sqlite: ['sql', 'databases'],
  'sql server': ['sql', 'databases'],
  sql: ['databases'],
  prisma: ['orm', 'databases'],
  typeorm: ['orm', 'databases'],
  sequelize: ['orm', 'databases'],
  mongodb: ['nosql', 'databases'],
  redis: ['nosql', 'databases'],
  rest: ['api', 'http', 'json'],
  graphql: ['api', 'http', 'json'],
  openapi: ['api', 'rest'],
  express: ['nodejs'],
  nestjs: ['nodejs'],
  fastify: ['nodejs'],
  nodejs: ['javascript'],
  nextjs: ['react'],
  nuxt: ['vue'],
  react: ['frontend framework', 'javascript'],
  vue: ['frontend framework', 'javascript'],
  angular: ['frontend framework', 'typescript'],
  svelte: ['frontend framework', 'javascript'],
  typescript: ['javascript'],
  tailwindcss: ['css'],
  bootstrap: ['css'],
  'docker compose': ['docker'],
  'github actions': ['ci/cd'],
  'gitlab ci': ['ci/cd'],
  jenkins: ['ci/cd'],
  github: ['git'],
  gitlab: ['git'],
  vitest: ['testing'],
  jest: ['testing'],
  playwright: ['testing'],
  cypress: ['testing'],
  pytest: ['testing'],
  junit: ['testing'],
  aws: ['cloud'],
  gcp: ['cloud'],
  azure: ['cloud'],
  figma: ['ui/ux'],
  openai: ['llm'],
  gemini: ['llm'],
  chatgpt: ['llm'],
  claude: ['llm'],
  llm: ['ai', 'ai tools'],
  jetpack: ['kotlin'],
  'jetpack compose': ['kotlin', 'android'],
  'kotlin multiplatform': ['kotlin'],
  swiftui: ['swift', 'ios'],
  erd: ['diagrams'],
  uml: ['diagrams'],
};

/** Concrete products that carry no broader implication but must still be recognizable in prose. */
const EXTRA_KNOWN_TECH = [
  'java', 'kotlin', 'swift', 'go', 'rust', 'python', 'php', 'ruby', 'csharp', 'dotnet', 'springboot',
  'django', 'flask', 'fastapi', 'laravel', 'rails', 'flutter', 'react native', 'android', 'ios',
  'kubernetes', 'terraform', 'ansible', 'helm', 'kafka', 'rabbitmq', 'bullmq', 'nginx', 'grpc',
  'prometheus', 'grafana', 'opentelemetry', 'elasticsearch', 'clickhouse', 'cassandra', 'dynamodb',
  'snowflake', 'spark', 'hadoop', 'airflow', 'tensorflow', 'pytorch', 'langchain', 'linux', 'docker',
  'jira', 'trello', 'notion', 'confluence', 'power bi', 'tableau', 'three.js', 'webpack', 'vite',
  'microservices', 'webrtc', 'websocket', 'oauth', 'jwt', 'stripe', 'git', 'firebase', 'supabase',
  'storybook', 'selenium', 'solidity', 'c++', 'html', 'css', 'json', 'vercel', 'cloudflare',
];

/** Words that are ordinary English unless written as the product name. */
const CASE_SENSITIVE_PATTERNS: Record<string, RegExp> = {
  go: /(?<![\p{L}\p{N}])(?:Go|Golang|golang)(?![\p{L}\p{N}])/u,
  rest: /(?<![\p{L}\p{N}])REST(?:ful)?(?![\p{L}\p{N}])/u,
  react: /(?<![\p{L}\p{N}])(?:React(?:\.?js|JS)?|reactjs|react\.js)(?![\p{L}\p{N}])/u,
  express: /(?<![\p{L}\p{N}])(?:Express(?:\.?js|JS)?|expressjs|express\.js)(?![\p{L}\p{N}])/u,
  nodejs: /(?<![\p{L}\p{N}])(?:Node|[Nn]ode\.?[Jj][Ss])(?![\p{L}\p{N}])/u,
  nextjs: /(?<![\p{L}\p{N}])[Nn]ext\.?[Jj][Ss](?![\p{L}\p{N}])/u,
  nestjs: /(?<![\p{L}\p{N}])[Nn]est\.?[Jj][Ss](?![\p{L}\p{N}])/u,
  swift: /(?<![\p{L}\p{N}])Swift(?![\p{L}\p{N}])/u,
  rust: /(?<![\p{L}\p{N}])Rust(?![\p{L}\p{N}])/u,
  ruby: /(?<![\p{L}\p{N}])Ruby(?![\p{L}\p{N}])/u,
  rails: /(?<![\p{L}\p{N}])Rails(?![\p{L}\p{N}])/u,
  spark: /(?<![\p{L}\p{N}])Spark(?![\p{L}\p{N}])/u,
  helm: /(?<![\p{L}\p{N}])Helm(?![\p{L}\p{N}])/u,
  flask: /(?<![\p{L}\p{N}])Flask(?![\p{L}\p{N}])/u,
  notion: /(?<![\p{L}\p{N}])Notion(?![\p{L}\p{N}])/u,
  stripe: /(?<![\p{L}\p{N}])Stripe(?![\p{L}\p{N}])/u,
  claude: /(?<![\p{L}\p{N}])Claude(?![\p{L}\p{N}])/u,
  jetpack: /(?<![\p{L}\p{N}])Jetpack(?![\p{L}\p{N}])/u,
  vite: /(?<![\p{L}\p{N}])Vite(?![\p{L}\p{N}])/u,
};

/** Broad concepts: useful for matching requirements, too vague to prove or disprove a claim. */
const GENERIC_CONCEPTS = new Set([
  'api', 'http', 'json', 'databases', 'testing', 'cloud', 'frontend framework', 'ai', 'ai tools',
  'llm', 'orm', 'nosql', 'ui/ux', 'diagrams', 'oop', 'data structures', 'algorithms',
  'responsive design', 'ci/cd', 'html', 'css', 'android', 'ios', 'microservices',
]);

export function normalizeTechToken(raw: string): string {
  const collapsed = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (TECH_ALIAS_MAP[collapsed]) return TECH_ALIAS_MAP[collapsed];
  const cleaned = collapsed
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .trim();
  if (TECH_ALIAS_MAP[cleaned]) return TECH_ALIAS_MAP[cleaned];
  const withoutVersion = cleaned.replace(/\s+v?\d+(?:\.\d+)*(?:\+|x)?$/, '').trim();
  return TECH_ALIAS_MAP[withoutVersion] ?? withoutVersion;
}

/**
 * Normalized terms named by a label, including each side of composite labels such as
 * "Docker & Docker Compose", "OpenAPI / Swagger" or "Object-Oriented Programming (OOP)".
 */
export function techTermsOf(label: string): Set<string> {
  const terms = new Set<string>();
  const add = (raw: string) => {
    const term = normalizeTechToken(raw);
    if (term.length >= 2) terms.add(term);
  };
  add(label);
  if (GENERIC_CONCEPTS.has(normalizeTechToken(label))) return terms;

  const inside = [...label.matchAll(/\(([^)]*)\)/g)].map((match) => match[1] ?? '');
  for (const chunk of [label.replace(/\([^)]*\)/g, ' '), ...inside]) {
    for (const part of chunk.split(/\s*(?:[/&,+]|\band\b|\bor\b)\s+|\s+[/&+]\s*|\//i)) {
      if (part.trim().length >= 2) add(part);
    }
  }
  return terms;
}

/** Transitive closure over the broader concepts each term proves. */
export function expandTechTerms(terms: Iterable<string>): Set<string> {
  const expanded = new Set<string>(terms);
  const queue = [...expanded];
  while (queue.length > 0) {
    for (const implied of TECH_IMPLIES[queue.pop()!] ?? []) {
      if (!expanded.has(implied)) {
        expanded.add(implied);
        queue.push(implied);
      }
    }
  }
  return expanded;
}

export function isGenericTechConcept(term: string): boolean {
  return GENERIC_CONCEPTS.has(term);
}

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const patternCache = new Map<string, RegExp>();

function patternFor(term: string): RegExp {
  const caseSensitive = CASE_SENSITIVE_PATTERNS[term];
  if (caseSensitive) return caseSensitive;
  const cached = patternCache.get(term);
  if (cached) return cached;
  const variants = new Set<string>([term]);
  for (const [alias, canonical] of Object.entries(TECH_ALIAS_MAP)) {
    if (canonical === term && alias.length >= 2) variants.add(alias);
  }
  const body = [...variants]
    .sort((a, b) => b.length - a.length)
    .map((variant) => escapeRegex(variant).replace(/ /g, '\\s+'))
    .join('|');
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`, 'iu');
  // Bounded: JD keywords are user-controlled, so never let the cache grow without limit.
  if (patternCache.size > 2_000) patternCache.clear();
  patternCache.set(term, pattern);
  return pattern;
}

/** True when the prose names the (already normalized) term or one of its spelling variants. */
export function textMentionsTerm(text: string, term: string): boolean {
  return term.length >= 2 && patternFor(term).test(text);
}

const KNOWN_TECH: readonly string[] = [
  ...new Set([
    ...Object.values(TECH_ALIAS_MAP),
    ...Object.keys(TECH_IMPLIES),
    ...EXTRA_KNOWN_TECH,
  ]),
];

/** Known technologies (normalized) named anywhere in free prose. */
export function extractKnownTech(text: string): Set<string> {
  return new Set(KNOWN_TECH.filter((term) => textMentionsTerm(text, term)));
}
