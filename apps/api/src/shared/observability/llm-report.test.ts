import assert from 'node:assert/strict';
import { it } from 'node:test';
import { formatLlmReport, type LlmObservation } from './llm-report.js';

function row(overrides: Partial<LlmObservation>, seconds: number): LlmObservation {
  return {
    traceId: 't1',
    type: 'GENERATION',
    name: 'JD_STRUCTURING',
    level: 'DEFAULT',
    statusMessage: '',
    environment: 'production',
    startTime: '2026-12-20T00:00:00.000Z',
    endTime: new Date(Date.parse('2026-12-20T00:00:00.000Z') + seconds * 1000).toISOString(),
    model: 'flash',
    totalUsage: 0,
    totalCost: null,
    metadata: {},
    ...overrides,
  };
}

it('summarizes calls per task and attempts per model', () => {
  const report = formatLlmReport([
    row({ type: 'SPAN', model: '', level: 'WARNING', metadata: { fallback: true } }, 12),
    row({ level: 'ERROR', statusMessage: 'LLM_TIMEOUT' }, 8),
    row({ model: 'lite', totalUsage: 300, totalCost: 0.01 }, 4),
    row({ traceId: 't2', type: 'SPAN', model: '', metadata: { fallback: 'false' } }, 3),
    row({ traceId: 't2', model: 'lite', totalUsage: 100, totalCost: 0.02 }, 3),
  ]);
  assert.match(report, /JD_STRUCTURING +2 +0% +50% +12\.0s +400 +\$0\.0300/);
  assert.match(report, /flash +1 +100% +8\.0s +LLM_TIMEOUT 1/);
  assert.match(report, /lite +2 +0% +0\.0s +-/);
  assert.equal(formatLlmReport([]), 'No calls found.');
});
