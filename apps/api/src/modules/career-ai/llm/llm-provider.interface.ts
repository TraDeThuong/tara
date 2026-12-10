import type { z } from 'zod';

export type LlmModelTier = 'fast' | 'primary';

export interface LlmStructuredRequest<TSchema extends z.ZodType> {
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
