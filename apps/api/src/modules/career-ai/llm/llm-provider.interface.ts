import type { z } from 'zod';

export type LlmModelTier = 'fast' | 'primary';

/** Business task behind a request; `HybridLlmProvider` routes on it. */
export type LlmTask =
  | 'JD_STRUCTURING'
  | 'COMPATIBILITY_ANALYSIS'
  | 'TAILORED_CV'
  | 'PROFILE_DIGEST'
  | 'PORTFOLIO_INSIGHTS';

export interface LlmStructuredRequest<TSchema extends z.ZodType> {
  task: LlmTask;
  schemaName: string;
  schema: TSchema;
  systemPrompt: string;
  userPrompt: string;
  promptVersion: string;
  modelTier?: LlmModelTier;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface LlmUsageTelemetry {
  provider: string;
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  estimatedCostUsd: number | null;
  /** Set when the requested primary model was unavailable and a fallback answered instead. */
  fallbackFromModel?: string;
}

export interface LlmStructuredResult<T> {
  data: T;
  usage: LlmUsageTelemetry;
}

/**
 * Strategy interface isolating AI Career Assistant orchestrators from concrete LLM SDKs.
 * Future providers (Gemini, Claude, or Stage 8 Python AI service) implement this contract.
 */
export interface LlmProvider {
  readonly providerName: string;
  generateStructured<TSchema extends z.ZodType>(
    request: LlmStructuredRequest<TSchema>,
  ): Promise<LlmStructuredResult<z.infer<TSchema>>>;
}
