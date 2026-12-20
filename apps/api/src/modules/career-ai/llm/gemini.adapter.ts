import { GoogleGenAI, type ContentListUnion } from '@google/genai';
import { z } from 'zod';
import { env, isGeminiConfigured } from '../../../shared/config/env.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { logger } from '../../../shared/logging/logger.js';
import { traceLlmAttempt } from '../../../shared/observability/llm-tracing.js';
import type {
  LlmProvider,
  LlmStructuredRequest,
  LlmStructuredResult,
} from './llm-provider.interface.js';
import {
  buildUsageTelemetry,
  estimateModelCostUsd,
  parseAndValidateJson,
  toStrictJsonSchema,
  type ModelPricingPerMillion,
} from './llm-utils.js';

// Reference paid-tier rates (Free Tier incurs $0 up to quota; tracked as telemetry estimate).
// Checked 2026-12-20; `gemini-3.8-flash` doubles to 1.5 / 7.5 on 2027-01-01.
const GEMINI_PRICING_USD: Record<string, ModelPricingPerMillion> = {
  'gemini-3.5-flash-lite': { inputUsd: 0.3, outputUsd: 2.5 },
  'gemini-3.8-flash': { inputUsd: 0.75, outputUsd: 3.75 },
  'gemini-2.5-flash-lite': { inputUsd: 0.1, outputUsd: 0.4 },
};

const TRANSIENT_RETRY_DELAY_MS = 1500;

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

function isTransientGeminiError(err: unknown): boolean {
  if (isAbortError(err)) return false;
  if (typeof err === 'object' && err !== null && 'status' in err) {
    if ((err as { status?: unknown }).status === 503) return true;
  }
  if (err instanceof Error) {
    return err.message.includes('"code":503') || err.message.includes('"UNAVAILABLE"');
  }
  return false;
}

function isRateLimitGeminiError(err: unknown): boolean {
  if (isAbortError(err)) return false;
  if (typeof err === 'object' && err !== null && 'status' in err) {
    if ((err as { status?: unknown }).status === 429) return true;
  }
  if (err instanceof Error) {
    return (
      err.message.includes('"code":429') ||
      err.message.includes('"RESOURCE_EXHAUSTED"')
    );
  }
  return false;
}

function getGeminiErrorCode(err: unknown): string {
  if (err instanceof AppError) return err.code;
  if (isAbortError(err)) return 'LLM_TIMEOUT';
  if (isTransientGeminiError(err)) return 'LLM_OVERLOADED';
  if (isRateLimitGeminiError(err)) return 'LLM_RATE_LIMITED';
  return 'LLM_PROVIDER_ERROR';
}

function isFallbackEligibleError(err: unknown): boolean {
  if (err instanceof AppError) {
    return (
      err.code === 'LLM_OVERLOADED' ||
      err.code === 'LLM_RATE_LIMITED' ||
      err.code === 'LLM_TIMEOUT'
    );
  }
  return (
    isAbortError(err) || isTransientGeminiError(err) || isRateLimitGeminiError(err)
  );
}

function sleepWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      const abortErr = new Error('Aborted');
      abortErr.name = 'AbortError';
      reject(abortErr);
      return;
    }

    const onAbort = () => {
      clearTimeout(timer);
      const abortErr = new Error('Aborted');
      abortErr.name = 'AbortError';
      reject(abortErr);
    };

    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export class GeminiLlmProvider implements LlmProvider {
  public readonly providerName = 'gemini';
  private client: GoogleGenAI | null = null;

  private getClient(): GoogleGenAI {
    if (!isGeminiConfigured()) {
      throw new AppError(
        503,
        'LLM_NOT_CONFIGURED',
        'Gemini API key is not configured on the server.',
      );
    }
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    }
    return this.client;
  }

  public resolveModel(tier: LlmStructuredRequest<z.ZodType>['modelTier']): string {
    return tier === 'fast' ? env.GEMINI_MODEL_FAST : env.GEMINI_MODEL_PRIMARY;
  }

  private async executeGenerateContent(params: {
    model: string;
    systemPrompt: string;
    contents: ContentListUnion;
    jsonSchema: Record<string, unknown>;
    temperature: number;
    maxOutputTokens?: number;
    timeoutMs?: number;
    isRepair?: boolean;
  }): Promise<{ rawContent: string; inputTokens: number; outputTokens: number }> {
    const client = this.getClient();
    const timeoutMs = params.timeoutMs ?? env.GEMINI_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      for (let attempt = 0; ; attempt += 1) {
        try {
          return await traceLlmAttempt(
            {
              provider: this.providerName,
              model: params.model,
              isRepair: params.isRepair,
              errorCodeOf: getGeminiErrorCode,
            },
            async (recordUsage) => {
              const response = await client.models.generateContent({
                model: params.model,
                contents: params.contents,
                config: {
                  abortSignal: controller.signal,
                  systemInstruction: params.systemPrompt,
                  temperature: params.temperature,
                  ...(params.maxOutputTokens !== undefined
                    ? { maxOutputTokens: params.maxOutputTokens }
                    : {}),
                  responseMimeType: 'application/json',
                  responseJsonSchema: params.jsonSchema,
                },
              });

              const inputTokens = response.usageMetadata?.promptTokenCount ?? 0;
              // Gemini reports reasoning separately from the answer but bills both as output.
              const reasoningTokens = response.usageMetadata?.thoughtsTokenCount ?? 0;
              const outputTokens =
                (response.usageMetadata?.candidatesTokenCount ?? 0) + reasoningTokens;
              recordUsage({
                inputTokens,
                outputTokens,
                reasoningTokens,
                costUsd: estimateModelCostUsd(
                  GEMINI_PRICING_USD,
                  params.model,
                  inputTokens,
                  outputTokens,
                ),
              });

              const rawContent = response.text;
              if (!rawContent) {
                throw new AppError(
                  502,
                  'LLM_PROVIDER_ERROR',
                  'Gemini returned an empty completion payload.',
                );
              }
              return { rawContent, inputTokens, outputTokens };
            },
          );
        } catch (err) {
          if (
            attempt === 0 &&
            !controller.signal.aborted &&
            isTransientGeminiError(err)
          ) {
            logger.warn(
              { model: params.model, delayMs: TRANSIENT_RETRY_DELAY_MS },
              'Gemini returned transient 503 UNAVAILABLE; retrying once',
            );
            await sleepWithAbort(TRANSIENT_RETRY_DELAY_MS, controller.signal);
            continue;
          }
          throw err;
        }
      }
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      if (isAbortError(err)) {
        throw new AppError(
          504,
          'LLM_TIMEOUT',
          `Gemini request timed out after ${timeoutMs}ms.`,
        );
      }
      if (isTransientGeminiError(err)) {
        logger.warn({ model: params.model }, 'Gemini model overloaded (503 UNAVAILABLE)');
        throw new AppError(
          503,
          'LLM_OVERLOADED',
          `Gemini model (${params.model}) is temporarily overloaded (503 high demand). Please try again shortly.`,
        );
      }
      if (isRateLimitGeminiError(err)) {
        logger.warn({ model: params.model }, 'Gemini API rate limit exceeded (429)');
        throw new AppError(
          429,
          'LLM_RATE_LIMITED',
          'Gemini API quota or rate limit exceeded (429). Please wait and retry.',
        );
      }
      logger.error({ err, model: params.model }, 'Gemini generateContent failed');
      throw new AppError(
        502,
        'LLM_PROVIDER_ERROR',
        'Failed to generate structured response from Gemini.',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  public async generateStructured<TSchema extends z.ZodType>(
    request: LlmStructuredRequest<TSchema>,
  ): Promise<LlmStructuredResult<z.infer<TSchema>>> {
    let activeModel = this.resolveModel(request.modelTier);
    let fallbackFromModel: string | undefined;
    const jsonSchema = toStrictJsonSchema(request.schema);
    const temperature = request.temperature ?? 0.2;
    const startedAt = Date.now();

    let firstAttempt: {
      rawContent: string;
      inputTokens: number;
      outputTokens: number;
    };

    const primaryAttemptTimeoutMs =
      activeModel !== env.GEMINI_MODEL_FAST
        ? Math.min(env.GEMINI_TIMEOUT_MS, Math.max(8_000, Math.floor(env.GEMINI_TIMEOUT_MS * 0.68)))
        : env.GEMINI_TIMEOUT_MS;

    try {
      firstAttempt = await this.executeGenerateContent({
        model: activeModel,
        systemPrompt: request.systemPrompt,
        contents: request.userPrompt,
        jsonSchema,
        temperature,
        maxOutputTokens: request.maxOutputTokens,
        timeoutMs: primaryAttemptTimeoutMs,
      });
    } catch (err) {
      if (activeModel !== env.GEMINI_MODEL_FAST && isFallbackEligibleError(err)) {
        logger.warn(
          {
            primaryModel: activeModel,
            fallbackModel: env.GEMINI_MODEL_FAST,
            reason: err instanceof AppError ? err.code : 'UPSTREAM_ERROR',
          },
          'Primary Gemini model unavailable; falling back to fast model',
        );
        fallbackFromModel = activeModel;
        activeModel = env.GEMINI_MODEL_FAST;
        firstAttempt = await this.executeGenerateContent({
          model: activeModel,
          systemPrompt: request.systemPrompt,
          contents: request.userPrompt,
          jsonSchema,
          temperature,
          maxOutputTokens: request.maxOutputTokens,
        });
      } else {
        throw err;
      }
    }

    let totalInputTokens = firstAttempt.inputTokens;
    let totalOutputTokens = firstAttempt.outputTokens;

    const firstValidation = parseAndValidateJson(
      firstAttempt.rawContent,
      request.schema,
    );
    if (firstValidation.ok) {
      return {
        data: firstValidation.data,
        usage: buildUsageTelemetry({
          provider: this.providerName,
          model: activeModel,
          promptVersion: request.promptVersion,
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
          startedAt,
          pricingTable: GEMINI_PRICING_USD,
          fallbackFromModel,
        }),
      };
    }

    logger.warn(
      {
        model: activeModel,
        schemaName: request.schemaName,
        error: firstValidation.errorSummary,
      },
      'Gemini structured output failed Zod validation; running single repair retry',
    );

    const repairContents: ContentListUnion = [
      { role: 'user', parts: [{ text: request.userPrompt }] },
      { role: 'model', parts: [{ text: firstAttempt.rawContent }] },
      {
        role: 'user',
        parts: [
          {
            text: `Your previous JSON failed schema validation: ${firstValidation.errorSummary}. Return corrected JSON matching the exact schema.`,
          },
        ],
      },
    ];

    const repairAttempt = await this.executeGenerateContent({
      model: activeModel,
      systemPrompt: request.systemPrompt,
      contents: repairContents,
      jsonSchema,
      temperature: 0,
      maxOutputTokens: request.maxOutputTokens,
      isRepair: true,
    });

    totalInputTokens += repairAttempt.inputTokens;
    totalOutputTokens += repairAttempt.outputTokens;

    const repairValidation = parseAndValidateJson(
      repairAttempt.rawContent,
      request.schema,
    );
    if (!repairValidation.ok) {
      throw AppError.unprocessable(
        'LLM_SCHEMA_INVALID',
        `LLM output did not match ${request.schemaName} after repair retry.`,
        { validationError: repairValidation.errorSummary },
      );
    }

    return {
      data: repairValidation.data,
      usage: buildUsageTelemetry({
        provider: this.providerName,
        model: activeModel,
        promptVersion: request.promptVersion,
        inputTokens: totalInputTokens,
        outputTokens: totalOutputTokens,
        startedAt,
        pricingTable: GEMINI_PRICING_USD,
        fallbackFromModel,
      }),
    };
  }
}

export const geminiLlmProvider = new GeminiLlmProvider();
