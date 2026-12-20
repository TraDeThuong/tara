/** The Langfuse v2 observation fields that the report reads. */
export interface LlmObservation {
  traceId: string;
  type: string;
  name: string;
  level: string;
  statusMessage: string | null;
  environment: string;
  startTime: string;
  endTime: string;
  model: string | null;
  totalUsage: number | null;
  totalCost: number | null;
  metadata: Record<string, unknown>;
}

const secondsOf = (o: LlmObservation) => (Date.parse(o.endTime) - Date.parse(o.startTime)) / 1000;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const percent = (part: number, total: number) => `${Math.round((part / total) * 100)}%`;

function p95(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(0.95 * sorted.length) - 1] ?? 0;
}

function groupBy(rows: LlmObservation[], keyOf: (row: LlmObservation) => string) {
  const groups = new Map<string, LlmObservation[]>();
  for (const row of rows) {
    groups.set(keyOf(row), [...(groups.get(keyOf(row)) ?? []), row]);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b));
}

function formatTable(rows: string[][]): string {
  const widths = rows[0]!.map((_, i) => Math.max(...rows.map((row) => row[i]!.length)));
  return rows.map((row) => row.map((cell, i) => cell.padEnd(widths[i]!)).join('  ').trimEnd()).join('\n');
}

/** One root span is one business call; its generations are the attempts (see `llm-tracing.ts`). */
export function formatLlmReport(observations: LlmObservation[]): string {
  const calls = observations.filter((o) => o.type === 'SPAN');
  const attempts = observations.filter((o) => o.type === 'GENERATION');
  if (calls.length === 0) {
    return 'No calls found.';
  }

  const byTask = groupBy(calls, (o) => o.name).map(([task, rows]) => {
    const traceIds = new Set(rows.map((o) => o.traceId));
    const own = attempts.filter((o) => traceIds.has(o.traceId));
    return [
      task,
      String(rows.length),
      percent(rows.filter((o) => o.level === 'ERROR').length, rows.length),
      percent(rows.filter((o) => String(o.metadata.fallback) === 'true').length, rows.length),
      `${p95(rows.map(secondsOf)).toFixed(1)}s`,
      String(sum(own.map((o) => o.totalUsage ?? 0))),
      `$${sum(own.map((o) => o.totalCost ?? 0)).toFixed(4)}`,
    ];
  });

  const byModel = groupBy(attempts, (o) => o.model || 'unknown').map(([model, rows]) => {
    const failed = rows.filter((o) => o.level === 'ERROR');
    const reasons = groupBy(failed, (o) => o.statusMessage || 'UNKNOWN_ERROR')
      .map(([code, list]) => `${code} ${list.length}`)
      .join(', ');
    return [
      model,
      String(rows.length),
      percent(failed.length, rows.length),
      `${sum(failed.map(secondsOf)).toFixed(1)}s`,
      reasons || '-',
    ];
  });

  return [
    formatTable([['Task', 'Calls', 'Errors', 'Fallback', 'P95', 'Tokens', 'Cost'], ...byTask]),
    formatTable([['Model', 'Attempts', 'Failed', 'Time lost', 'Reasons'], ...byModel]),
  ].join('\n\n');
}
