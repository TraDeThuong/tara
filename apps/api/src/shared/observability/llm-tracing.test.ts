/** Runs the real Gemini adapter against fake Gemini and Langfuse servers and inspects what leaves the API. */
import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, beforeEach, describe, it } from 'node:test';
import { z } from 'zod';

const SECRET = 'my secret cv text';
const FAST = 'fake-fast';
const PRIMARY = 'fake-primary';

type GeminiReply = 'ok' | 'invalid' | 'empty' | 'overloaded' | 'broken' | 'hang';

interface Span {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  startTimeUnixNano: string;
  endTimeUnixNano: string;
  attributes: Record<string, string>;
}

let replies: GeminiReply[] = [];
let langfuseMode: 'ok' | 'error' | 'hang' = 'ok';
const received: Array<{ headers: IncomingMessage['headers']; url: string | undefined; body: string }> = [];
let gemini: Server;
let langfuse: Server;
let tracing: typeof import('./llm-tracing.js');
let llm: typeof import('../../modules/career-ai/llm/index.js');
let config: import('./llm-tracing.js').LlmTracingConfig;

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

function replyAsGemini(res: ServerResponse): void {
  const reply = replies.shift();
  if (reply === 'hang') return;
  res.setHeader('content-type', 'application/json');
  if (reply === 'overloaded' || reply === 'broken') {
    const code = reply === 'overloaded' ? 503 : 400;
    res.statusCode = code;
    res.end(JSON.stringify({ error: { code, message: SECRET, status: 'UNAVAILABLE_OR_BAD' } }));
    return;
  }
  const text = reply === 'ok' ? `{"answer":"${SECRET}"}` : `{"wrong":"${SECRET}"}`;
  res.end(
    JSON.stringify({
      candidates: reply === 'empty' ? [] : [{ content: { role: 'model', parts: [{ text }] } }],
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 20, thoughtsTokenCount: 30 },
    }),
  );
}

function call(modelTier: 'fast' | 'primary' = 'primary') {
  return llm.getLlmProvider('gemini').generateStructured({
    task: 'TAILORED_CV',
    schemaName: 'Test',
    schema: z.object({ answer: z.string() }),
    systemPrompt: `system ${SECRET}`,
    userPrompt: `user ${SECRET}`,
    promptVersion: 'test-v1',
    modelTier,
  });
}

/** Returns the only trace sent since the last test: its root and its attempts in order. */
async function takeTrace(): Promise<{ root: Span; attempts: Span[] }> {
  await tracing.flushLlmTracing();
  assert.equal(received.length, 1);
  const { body } = received[0]!;
  assert.ok(!body.includes('secret'), 'content must never leave the API');
  const parsed = JSON.parse(body) as {
    resourceSpans: Array<{
      scopeSpans: Array<{
        spans: Array<
          Omit<Span, 'attributes'> & {
            attributes: Array<{ key: string; value: { stringValue: string } }>;
          }
        >;
      }>;
    }>;
  };
  const spans: Span[] = parsed.resourceSpans[0]!.scopeSpans[0]!.spans.map((span) => ({
    ...span,
    attributes: Object.fromEntries(span.attributes.map((a) => [a.key, a.value.stringValue])),
  }));
  const [root, ...attempts] = spans;
  for (const attempt of attempts) {
    assert.equal(attempt.parentSpanId, root!.spanId);
    assert.equal(attempt.traceId, root!.traceId);
    assert.ok(BigInt(attempt.endTimeUnixNano) >= BigInt(attempt.startTimeUnixNano));
  }
  return { root: root!, attempts };
}

const metadata = (span: Span, key: string) => span.attributes[`langfuse.observation.metadata.${key}`];
const statusOf = (span: Span) => span.attributes['langfuse.observation.status_message'];
const namesOf = (spans: Span[]) => spans.map((span) => span.name.replace('TAILORED_CV ', ''));

before(async () => {
  gemini = createServer((req, res) => {
    req.resume();
    req.on('end', () => replyAsGemini(res));
  });
  langfuse = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      received.push({ headers: req.headers, url: req.url, body: Buffer.concat(chunks).toString() });
      if (langfuseMode === 'hang') return;
      res.statusCode = langfuseMode === 'error' ? 500 : 200;
      res.end('{}');
    });
  });
  // `env` is read once at import time, so the fake servers must be configured before the imports.
  process.env.GOOGLE_GEMINI_BASE_URL = await listen(gemini);
  process.env.GEMINI_API_KEY = 'fake-key';
  process.env.GEMINI_MODEL_FAST = FAST;
  process.env.GEMINI_MODEL_PRIMARY = PRIMARY;
  process.env.GEMINI_TIMEOUT_MS = '1900';
  process.env.LANGFUSE_SECRET_KEY = '';
  process.env.LANGFUSE_PROJECT_ID = '';
  config = { baseUrl: await listen(langfuse), secretKey: 'sk-lf-test', projectId: 'project-1', environment: 'test' };
  tracing = await import('./llm-tracing.js');
  llm = await import('../../modules/career-ai/llm/index.js');
});

beforeEach(() => {
  replies = [];
  received.length = 0;
  langfuseMode = 'ok';
});

after(() => {
  for (const server of [gemini, langfuse]) {
    server.close();
    server.closeAllConnections();
  }
});

describe('LLM tracing', () => {
  it('sends nothing without keys', async () => {
    tracing.initLlmTracing();
    replies = ['ok'];
    assert.deepEqual((await call('fast')).data, { answer: SECRET });
    await tracing.flushLlmTracing();
    assert.equal(received.length, 0);
  });

  it('records one successful call with tokens, including reasoning tokens', async () => {
    tracing.initLlmTracing(config);
    replies = ['ok'];
    const result = await call('fast');
    assert.equal(result.usage.outputTokens, 50);

    const { root, attempts } = await takeTrace();
    assert.equal(received[0]!.url, '/api/public/otel/v1/traces');
    assert.equal(received[0]!.headers.authorization, 'Bearer sk-lf-test');
    assert.equal(received[0]!.headers['langfuse-project-id'], 'project-1');
    assert.equal(root.name, 'TAILORED_CV');
    assert.equal(root.attributes['langfuse.version'], 'test-v1');
    assert.equal(metadata(root, 'fallback'), 'false');
    assert.deepEqual(namesOf(attempts), ['primary']);
    assert.equal(attempts[0]!.attributes['langfuse.observation.model.name'], FAST);
    assert.deepEqual(JSON.parse(attempts[0]!.attributes['langfuse.observation.usage_details']!), {
      input: 100,
      output: 50,
      total: 150,
    });
    assert.equal(metadata(attempts[0]!, 'reasoning_tokens'), '30');
  });

  it('records a timeout followed by the fallback model', async () => {
    replies = ['hang', 'ok'];
    await call();
    const { root, attempts } = await takeTrace();
    assert.deepEqual(namesOf(attempts), ['primary', 'fallback']);
    assert.equal(statusOf(attempts[0]!), 'LLM_TIMEOUT');
    assert.equal(statusOf(attempts[1]!), undefined);
    assert.equal(metadata(root, 'fallback'), 'true');
    assert.equal(metadata(root, 'final_model'), FAST);
    assert.equal(root.attributes['langfuse.observation.level'], 'WARNING');
  });

  it('records a retry after a temporary overload', async () => {
    replies = ['overloaded', 'ok'];
    await call('fast');
    const { root, attempts } = await takeTrace();
    assert.deepEqual(namesOf(attempts), ['primary', 'retry']);
    assert.equal(statusOf(attempts[0]!), 'LLM_OVERLOADED');
    assert.equal(metadata(root, 'fallback'), 'false');
  });

  it('records a schema repair', async () => {
    replies = ['invalid', 'ok'];
    await call('fast');
    const { root, attempts } = await takeTrace();
    assert.deepEqual(namesOf(attempts), ['primary', 'repair']);
    assert.equal(metadata(root, 'repair'), 'true');
  });

  it('records failed calls and still throws the original error', async () => {
    replies = ['invalid', 'invalid'];
    await assert.rejects(call('fast'), { code: 'LLM_SCHEMA_INVALID' });
    const schemaFailure = await takeTrace();
    assert.equal(statusOf(schemaFailure.root), 'LLM_SCHEMA_INVALID');
    assert.equal(schemaFailure.root.attributes['langfuse.observation.level'], 'ERROR');

    received.length = 0;
    replies = ['broken'];
    await assert.rejects(call('fast'), { code: 'LLM_PROVIDER_ERROR' });
    assert.equal(statusOf((await takeTrace()).attempts[0]!), 'LLM_PROVIDER_ERROR');

    received.length = 0;
    replies = ['empty'];
    await assert.rejects(call('fast'), { code: 'LLM_PROVIDER_ERROR' });
    const { attempts } = await takeTrace();
    assert.ok(attempts[0]!.attributes['langfuse.observation.usage_details'], 'tokens were still used');
  });

  it('keeps parallel calls in separate traces', async () => {
    replies = ['ok', 'ok', 'ok'];
    await Promise.all([call('fast'), call('fast'), call('fast')]);
    await tracing.flushLlmTracing();
    assert.equal(received.length, 3);
    for (const { body } of received) {
      assert.equal(body.match(/"spanId"/g)?.length, 2);
    }
  });

  it('groups an eval run in a session and sends its scores without text', async () => {
    tracing.initLlmTracing({ ...config, environment: 'eval', sessionId: 'eval-1' });
    replies = ['ok'];
    await call('fast');
    const { root, attempts } = await takeTrace();
    for (const span of [root, ...attempts]) {
      assert.equal(span.attributes['langfuse.environment'], 'eval');
      assert.equal(span.attributes['langfuse.session.id'], 'eval-1');
    }

    received.length = 0;
    const score = { name: 'gate-1', value: 1, dataType: 'BOOLEAN' as const };
    assert.equal(await tracing.sendSessionScores([{ ...score, comment: SECRET } as typeof score]), true);
    assert.equal(received[0]!.url, '/api/public/scores');
    assert.deepEqual(JSON.parse(received[0]!.body), [{ sessionId: 'eval-1', ...score }]);

    tracing.initLlmTracing(config);
    assert.equal(await tracing.sendSessionScores([score]), false, 'production calls have no session');
  });

  it('never fails or slows a call when Langfuse is broken', async () => {
    langfuseMode = 'error';
    replies = ['ok'];
    assert.deepEqual((await call('fast')).data, { answer: SECRET });
    await tracing.flushLlmTracing();

    for (const bad of [
      { ...config, baseUrl: 'http://127.0.0.1:1' },
      { ...config, baseUrl: 'not a url' },
      { ...config, secretKey: 'bad\nkey' },
    ]) {
      tracing.initLlmTracing(bad);
      replies = ['ok'];
      assert.deepEqual((await call('fast')).data, { answer: SECRET });
      await tracing.flushLlmTracing();
    }

    tracing.initLlmTracing(config);
    langfuseMode = 'hang';
    replies = ['ok'];
    const startedAt = Date.now();
    await call('fast');
    assert.ok(Date.now() - startedAt < 1_000, 'the call must not wait for Langfuse');
    await tracing.flushLlmTracing();
    assert.ok(Date.now() - startedAt < 4_000, 'shutdown must not wait for Langfuse');
  });
});
