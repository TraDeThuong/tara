import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';
import { env } from '../config/env.js';
import { logger } from '../logging/logger.js';
import { getErrorCode, releaseFromImage } from './error-tracking.js';

const SEND_TIMEOUT_MS = 5_000;
const FLUSH_TIMEOUT_MS = 2_000;
const MAX_PENDING_SENDS = 20;

export interface LlmTracingConfig {
  baseUrl: string;
  secretKey: string;
  projectId: string;
  /** Keeps eval runs apart from production calls. */
  environment: string;
  /** Groups the calls of one eval run, so its gate scores can be attached to it. */
  sessionId?: string | undefined;
}

export interface LlmScore {
  name: string;
  value: number;
  dataType: 'NUMERIC' | 'BOOLEAN';
}

/**
 * Everything a trace may contain (`DEC-067`): no prompt, output, or error message. The functions below
 * never receive the request or the result, so content cannot be added by accident.
 */
export interface LlmCallInfo {
  task: string;
  promptVersion: string;
  modelTier: string;
}

export interface LlmAttemptInfo {
  provider: string;
  model: string;
  /** The attempt asks the model to fix output that failed schema validation. */
  isRepair?: boolean | undefined;
  /** Classifies a raw SDK error; by default the error's own `code` is used. */
  errorCodeOf?: (error: unknown) => string | undefined;
}

export interface LlmAttemptUsage {
  inputTokens: number;
  /** Includes reasoning tokens. */
  outputTokens: number;
  reasoningTokens: number;
  costUsd: number | null;
}

type AttemptKind = 'primary' | 'retry' | 'fallback' | 'repair';

interface Attempt {
  kind: AttemptKind;
  provider: string;
  model: string;
  startedAt: number;
  endedAt: number;
  errorCode?: string | undefined;
  usage?: LlmAttemptUsage | undefined;
}

let config: LlmTracingConfig | null = null;
const activeCall = new AsyncLocalStorage<Attempt[]>();
const pendingSends = new Set<Promise<void>>();

/** Start LLM tracing when the Langfuse keys are set. A wrong value must never stop the API. */
export function initLlmTracing(override: Partial<LlmTracingConfig> = {}): boolean {
  const {
    baseUrl = env.LANGFUSE_BASE_URL,
    secretKey = env.LANGFUSE_SECRET_KEY,
    projectId = env.LANGFUSE_PROJECT_ID,
    environment = env.NODE_ENV,
    sessionId,
  } = override;
  if (!secretKey || !projectId) {
    if (secretKey || projectId) {
      logger.warn('LLM tracing needs both LANGFUSE_SECRET_KEY and LANGFUSE_PROJECT_ID; it is disabled');
    }
    return false;
  }
  config = { baseUrl, secretKey, projectId, environment, sessionId };
  logger.info('LLM tracing enabled');
  return true;
}

/** Attach scores to the current session. Names and numbers only: a comment could quote a CV or JD. */
export async function sendSessionScores(scores: LlmScore[]): Promise<boolean> {
  const sessionId = config?.sessionId;
  if (!config || !sessionId) {
    return false;
  }
  return postToLangfuse(
    config,
    '/api/public/scores',
    scores.map(({ name, value, dataType }) => ({ sessionId, name, value, dataType })),
  );
}

/** Trace one business call. The attempts made inside `run` become its children. */
export async function traceLlmCall<T>(info: LlmCallInfo, run: () => Promise<T>): Promise<T> {
  if (!config) {
    return run();
  }
  const attempts: Attempt[] = [];
  const startedAt = Date.now();
  try {
    const result = await activeCall.run(attempts, run);
    sendTrace(info, attempts, startedAt);
    return result;
  } catch (error) {
    sendTrace(info, attempts, startedAt, getErrorCode(error) ?? 'UNKNOWN_ERROR');
    throw error;
  }
}

/** Record one request to a model. `recordUsage` is separate so a failed attempt can still report tokens. */
export async function traceLlmAttempt<T>(
  info: LlmAttemptInfo,
  run: (recordUsage: (usage: LlmAttemptUsage) => void) => Promise<T>,
): Promise<T> {
  const attempts = activeCall.getStore();
  if (!attempts) {
    return run(() => {});
  }
  const attempt: Attempt = {
    kind: getAttemptKind(info, attempts.at(-1)),
    provider: info.provider,
    model: info.model,
    startedAt: Date.now(),
    endedAt: 0,
  };
  attempts.push(attempt);
  try {
    return await run((usage) => {
      attempt.usage = usage;
    });
  } catch (error) {
    attempt.errorCode = (info.errorCodeOf ?? getErrorCode)(error) ?? 'UNKNOWN_ERROR';
    throw error;
  } finally {
    attempt.endedAt = Date.now();
  }
}

/** Wait briefly for traces that are still being sent before the process exits. */
export async function flushLlmTracing(): Promise<void> {
  if (pendingSends.size === 0) {
    return;
  }
  let timer: NodeJS.Timeout | undefined;
  await Promise.race([
    Promise.all(pendingSends),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, FLUSH_TIMEOUT_MS);
    }),
  ]);
  clearTimeout(timer);
}

function getAttemptKind(info: LlmAttemptInfo, previous: Attempt | undefined): AttemptKind {
  if (info.isRepair) return 'repair';
  if (!previous) return 'primary';
  return previous.model === info.model ? 'retry' : 'fallback';
}

function sendTrace(
  info: LlmCallInfo,
  attempts: Attempt[],
  startedAt: number,
  errorCode?: string,
): void {
  if (!config) {
    return;
  }
  if (pendingSends.size >= MAX_PENDING_SENDS) {
    logger.warn('Too many LLM traces are waiting to be sent; dropping one');
    return;
  }
  // `postToLangfuse` handles its own errors, so this promise never rejects and the caller never waits for it.
  const send = postTrace(config, info, attempts, startedAt, Date.now(), errorCode).finally(() => {
    pendingSends.delete(send);
  });
  pendingSends.add(send);
}

async function postTrace(
  target: LlmTracingConfig,
  info: LlmCallInfo,
  attempts: Attempt[],
  startedAt: number,
  endedAt: number,
  errorCode: string | undefined,
): Promise<void> {
  const payload = buildOtlpPayload(target, info, attempts, startedAt, endedAt, errorCode);
  await postToLangfuse(target, '/api/public/otel/v1/traces', payload);
}

async function postToLangfuse(
  target: LlmTracingConfig,
  path: string,
  payload: unknown,
): Promise<boolean> {
  try {
    const response = await fetch(`${target.baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${target.secretKey}`,
        'langfuse-project-id': target.projectId,
        // Without this header, new traces can take up to 10 minutes to appear.
        'x-langfuse-ingestion-version': '4',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    await response.body?.cancel();
    // 207 means that only part of a batch was accepted.
    const accepted = response.ok && response.status !== 207;
    if (!accepted) {
      logger.warn({ status: response.status, path }, 'Langfuse rejected an LLM trace or score');
    }
    return accepted;
  } catch (err) {
    // Only the name: an invalid header error quotes the secret key in its message.
    logger.warn({ reason: err instanceof Error ? err.name : 'unknown' }, 'Failed to send an LLM trace or score');
    return false;
  }
}

/** Build the OTLP/JSON body directly; the OpenTelemetry SDK would cost memory for a single call site. */
function buildOtlpPayload(
  target: LlmTracingConfig,
  info: LlmCallInfo,
  attempts: Attempt[],
  startedAt: number,
  endedAt: number,
  errorCode: string | undefined,
) {
  const traceId = randomBytes(16).toString('hex');
  const rootSpanId = randomBytes(8).toString('hex');
  const release = releaseFromImage(env.TARA_API_IMAGE);
  const lastAttempt = attempts.at(-1);
  const hasFallback = attempts.some((attempt) => attempt.kind === 'fallback');
  const hasRepair = attempts.some((attempt) => attempt.kind === 'repair');

  // Langfuse filters on single observations, so shared fields are repeated on every span.
  const shared = {
    'langfuse.trace.name': info.task,
    'langfuse.environment': target.environment,
    ...(target.sessionId ? { 'langfuse.session.id': target.sessionId } : {}),
    'langfuse.version': info.promptVersion,
    ...(release ? { 'langfuse.release': release } : {}),
    'langfuse.observation.metadata.task': info.task,
  };

  const root = buildSpan({
    traceId,
    spanId: rootSpanId,
    name: info.task,
    startedAt,
    endedAt,
    errorCode,
    attributes: {
      ...shared,
      'langfuse.observation.type': 'span',
      'langfuse.observation.level': errorCode
        ? 'ERROR'
        : hasFallback || hasRepair
          ? 'WARNING'
          : 'DEFAULT',
      'langfuse.observation.metadata.model_tier': info.modelTier,
      'langfuse.observation.metadata.final_model': lastAttempt?.model ?? 'none',
      'langfuse.observation.metadata.attempts': String(attempts.length),
      'langfuse.observation.metadata.fallback': String(hasFallback),
      'langfuse.observation.metadata.repair': String(hasRepair),
    },
  });

  // Tokens and cost live only on the attempts; repeating them on the root would double the totals.
  const children = attempts.map((attempt) =>
    buildSpan({
      traceId,
      spanId: randomBytes(8).toString('hex'),
      parentSpanId: rootSpanId,
      name: `${info.task} ${attempt.kind}`,
      startedAt: attempt.startedAt,
      endedAt: attempt.endedAt,
      errorCode: attempt.errorCode,
      attributes: {
        ...shared,
        'langfuse.observation.type': 'generation',
        'langfuse.observation.level': attempt.errorCode ? 'ERROR' : 'DEFAULT',
        'langfuse.observation.model.name': attempt.model,
        'langfuse.observation.metadata.provider': attempt.provider,
        'langfuse.observation.metadata.attempt_kind': attempt.kind,
        ...(attempt.usage
          ? {
              'langfuse.observation.usage_details': JSON.stringify({
                input: attempt.usage.inputTokens,
                output: attempt.usage.outputTokens,
                total: attempt.usage.inputTokens + attempt.usage.outputTokens,
              }),
              'langfuse.observation.metadata.reasoning_tokens': String(attempt.usage.reasoningTokens),
              ...(attempt.usage.costUsd === null
                ? {}
                : {
                    'langfuse.observation.cost_details': JSON.stringify({
                      total: attempt.usage.costUsd,
                    }),
                  }),
            }
          : {}),
      },
    }),
  );

  return {
    resourceSpans: [
      {
        resource: { attributes: toOtlpAttributes({ 'service.name': 'tara-api' }) },
        scopeSpans: [{ scope: { name: 'tara-llm' }, spans: [root, ...children] }],
      },
    ],
  };
}

function buildSpan(span: {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  name: string;
  startedAt: number;
  endedAt: number;
  errorCode: string | undefined;
  attributes: Record<string, string>;
}) {
  return {
    traceId: span.traceId,
    spanId: span.spanId,
    ...(span.parentSpanId ? { parentSpanId: span.parentSpanId } : {}),
    name: span.name,
    kind: 1,
    startTimeUnixNano: `${span.startedAt}000000`,
    endTimeUnixNano: `${span.endedAt}000000`,
    attributes: toOtlpAttributes({
      ...span.attributes,
      ...(span.errorCode ? { 'langfuse.observation.status_message': span.errorCode } : {}),
    }),
    status: { code: span.errorCode ? 2 : 1 },
  };
}

function toOtlpAttributes(attributes: Record<string, string>) {
  return Object.entries(attributes).map(([key, value]) => ({ key, value: { stringValue: value } }));
}
