/**
 * Per-task and per-model summary of the production LLM calls stored in Langfuse.
 *
 *   docker exec tara-api-prod node dist/scripts/llm-report.js [days]     # default: 7
 */
import { env } from '../shared/config/env.js';
import { formatLlmReport, type LlmObservation } from '../shared/observability/llm-report.js';

const PAGE_SIZE = 100;
const MAX_PAGES = 50;

async function fetchObservations(since: Date): Promise<LlmObservation[]> {
  const { LANGFUSE_BASE_URL, LANGFUSE_SECRET_KEY, LANGFUSE_PROJECT_ID } = env;
  if (!LANGFUSE_SECRET_KEY || !LANGFUSE_PROJECT_ID) {
    throw new Error('LANGFUSE_SECRET_KEY and LANGFUSE_PROJECT_ID are required');
  }
  const observations: LlmObservation[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const query = new URLSearchParams({
      limit: String(PAGE_SIZE),
      fields: 'core,basic,time,model,usage,metadata',
      fromStartTime: since.toISOString(),
      toStartTime: new Date().toISOString(),
      ...(cursor ? { cursor } : {}),
    });
    const response = await fetch(`${LANGFUSE_BASE_URL}/api/public/v2/observations?${query}`, {
      headers: {
        authorization: `Bearer ${LANGFUSE_SECRET_KEY}`,
        'langfuse-project-id': LANGFUSE_PROJECT_ID,
      },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      throw new Error(`Langfuse returned HTTP ${response.status}`);
    }
    const body = (await response.json()) as { data: LlmObservation[]; meta?: { cursor?: string } };
    observations.push(...body.data);
    cursor = body.meta?.cursor;
    if (!cursor) {
      return observations;
    }
  }
  console.warn(`Stopped after ${MAX_PAGES * PAGE_SIZE} rows; use fewer days for a complete report`);
  return observations;
}

async function main(): Promise<void> {
  const days = Number(process.argv[2] ?? 7);
  if (!Number.isFinite(days) || days <= 0) {
    throw new Error('Usage: llm-report [days]');
  }
  const observations = await fetchObservations(new Date(Date.now() - days * 86_400_000));
  console.log(`LLM calls in production, last ${days} day(s)\n`);
  console.log(formatLlmReport(observations.filter((o) => o.environment === 'production')));
}

main().catch((err: unknown) => {
  // Only the name for other errors: an invalid header error quotes the secret key.
  console.error(err instanceof Error && err.name === 'Error' ? err.message : 'Failed to read Langfuse');
  process.exitCode = 1;
});
