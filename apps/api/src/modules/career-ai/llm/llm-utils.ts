import { z } from 'zod';
import type { LlmUsageTelemetry } from './llm-provider.interface.js';

export interface ModelPricingPerMillion {
  inputUsd: number;
  outputUsd: number;
}

export function estimateModelCostUsd(
  pricingTable: Record<string, ModelPricingPerMillion>,
  model: string,
  inputTokens: number,
  outputTokens: number,
): number | null {
  const pricing = pricingTable[model];
  if (!pricing) {
    return null;
  }
  const cost =
    (inputTokens * pricing.inputUsd + outputTokens * pricing.outputUsd) / 1_000_000;
  return Number(cost.toFixed(6));
}

export function toStrictJsonSchema(schema: z.ZodType): Record<string, unknown> {
  const jsonSchema = z.toJSONSchema(schema) as Record<string, unknown>;
  const { $schema: _omit, ...rest } = jsonSchema;
  return rest;
}

export function formatZodIssues(error: z.ZodError): string {
  return error.issues
    .slice(0, 8)
    .map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`)
    .join('; ');
}

export function parseAndValidateJson<TSchema extends z.ZodType>(
  rawContent: string,
  schema: TSchema,
): { ok: true; data: z.infer<TSchema> } | { ok: false; errorSummary: string } {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawContent);
  } catch {
    return { ok: false, errorSummary: 'Response was not valid JSON.' };
  }

  const validation = schema.safeParse(parsedJson);
  if (!validation.success) {
    return { ok: false, errorSummary: formatZodIssues(validation.error) };
  }

  return { ok: true, data: validation.data };
}

export function buildUsageTelemetry(params: {
  provider: string;
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
  startedAt: number;
  pricingTable: Record<string, ModelPricingPerMillion>;
  fallbackFromModel?: string;
}): LlmUsageTelemetry {
  return {
    provider: params.provider,
    model: params.model,
    promptVersion: params.promptVersion,
    inputTokens: params.inputTokens,
    outputTokens: params.outputTokens,
    latencyMs: Date.now() - params.startedAt,
    estimatedCostUsd: estimateModelCostUsd(
      params.pricingTable,
      params.model,
      params.inputTokens,
      params.outputTokens,
    ),
    ...(params.fallbackFromModel ? { fallbackFromModel: params.fallbackFromModel } : {}),
  };
}
