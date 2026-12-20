import OpenAI from 'openai';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import { z } from 'zod';
import { env, isOpenAiConfigured } from '../../../shared/config/env.js';
import { AppError } from '../../../shared/errors/app-error.js';
import { logger } from '../../../shared/logging/logger.js';
import { traceLlmAttempt, type LlmAttemptUsage } from '../../../shared/observability/llm-tracing.js';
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

const OPENAI_PRICING_USD: Record<string, ModelPricingPerMillion> = {
  'gpt-6-luna': { inputUsd: 0.1, outputUsd: 0.5 },
  'gpt-6.1-terra': { inputUsd: 1.0, outputUsd: 5.0 },
  'gpt-6.2-sol': { inputUsd: 2.0, outputUsd: 10.0 },
  'gpt-6.2-astra': { inputUsd: 8.0, outputUsd: 40.0 },
  'gpt-4o-mini': { inputUsd: 0.15, outputUsd: 0.6 },
  'gpt-4.1-mini': { inputUsd: 0.4, outputUsd: 1.6 },
  'gpt-4.1': { inputUsd: 2.0, outputUsd: 8.0 },
  'gpt-4o': { inputUsd: 2.5, outputUsd: 10.0 },
};

// Reasoning tokens count toward `max_completion_tokens`, so reasoning models need headroom above the JSON budget.
const REASONING_TOKEN_HEADROOM = 4096;

/** Newer OpenAI models reject any non-default `temperature` with a 400; only the GPT-4 family accepts it. */
function isLegacyChatModel(model: string): boolean {
  return model.startsWith('gpt-4');
}

function isAbortOrTimeoutError(err: unknown): boolean {
  // SDK error classes keep `name === 'Error'`, so they must be matched by class.
  return (
    err instanceof OpenAI.APIUserAbortError ||
    err instanceof OpenAI.APIConnectionTimeoutError ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

interface CompletionParams {
  model: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  messages: ChatCompletionMessageParam[];
  temperature: number;
  maxOutputTokens?: number;
  signal: AbortSignal;
}

interface CompletionResult {
  rawContent: string;
  inputTokens: number;
  outputTokens: number;
}

export class OpenAiLlmProvider implements LlmProvider {
  public readonly providerName = 'openai';
  private client: OpenAI | null = null;

  private getClient(): OpenAI {
    if (!isOpenAiConfigured()) {
      throw new AppError(
        503,
        'LLM_NOT_CONFIGURED',
        'OpenAI API key is not configured on the server.',
      );
    }
    if (!this.client) {
      this.client = new OpenAI({
        apiKey: env.OPENAI_API_KEY,
        maxRetries: 1,
      });
    }
    return this.client;
  }

  public resolveModel(tier: LlmStructuredRequest<z.ZodType>['modelTier']): string {
    return tier === 'fast' ? env.OPENAI_MODEL_FAST : env.OPENAI_MODEL_PRIMARY;
  }

  /** The SDK's own network retry happens inside one traced attempt. */
  private executeCompletion(
    params: CompletionParams & { isRepair?: boolean },
  ): Promise<CompletionResult> {
    return traceLlmAttempt(
      { provider: this.providerName, model: params.model, isRepair: params.isRepair },
      (recordUsage) => this.requestCompletion(params, recordUsage),
    );
  }

  private async requestCompletion(
    params: CompletionParams,
    recordUsage: (usage: LlmAttemptUsage) => void,
  ): Promise<CompletionResult> {
    const client = this.getClient();
    try {
      const completion = await client.chat.completions.create(
        {
          model: params.model,
          messages: params.messages,
          ...(isLegacyChatModel(params.model)
            ? { temperature: params.temperature }
            : { reasoning_effort: 'low' as const }),
          ...(params.maxOutputTokens !== undefined
            ? {
                max_completion_tokens: isLegacyChatModel(params.model)
                  ? params.maxOutputTokens
                  : params.maxOutputTokens + REASONING_TOKEN_HEADROOM,
              }
            : {}),
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: params.schemaName,
              strict: true,
              schema: params.jsonSchema,
            },
          },
        },
        { signal: params.signal },
      );

      const inputTokens = completion.usage?.prompt_tokens ?? 0;
      const outputTokens = completion.usage?.completion_tokens ?? 0;
      recordUsage({
        inputTokens,
        outputTokens,
        reasoningTokens: completion.usage?.completion_tokens_details?.reasoning_tokens ?? 0,
        costUsd: estimateModelCostUsd(OPENAI_PRICING_USD, params.model, inputTokens, outputTokens),
      });

      const rawContent = completion.choices[0]?.message?.content;
      if (!rawContent) {
        throw new AppError(
          502,
          'LLM_PROVIDER_ERROR',
          'OpenAI returned an empty completion payload.',
        );
      }

      return { rawContent, inputTokens, outputTokens };
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      if (isAbortOrTimeoutError(err)) {
        throw new AppError(
          504,
          'LLM_TIMEOUT',
          `OpenAI request timed out after ${env.OPENAI_TIMEOUT_MS}ms.`,
        );
      }
      if (err instanceof OpenAI.RateLimitError) {
        logger.warn({ model: params.model, code: err.code }, 'OpenAI quota or rate limit exceeded (429)');
        throw new AppError(
          429,
          'LLM_RATE_LIMITED',
          err.code === 'insufficient_quota'
            ? 'OpenAI credit balance is exhausted. Add credit or switch LLM_PROVIDER.'
            : 'OpenAI rate limit exceeded (429). Please wait and retry.',
        );
      }
      if (err instanceof OpenAI.InternalServerError || err instanceof OpenAI.APIConnectionError) {
        logger.warn({ err, model: params.model }, 'OpenAI is temporarily unavailable');
        throw new AppError(503, 'LLM_OVERLOADED', 'OpenAI is temporarily unavailable. Please try again shortly.');
      }
      logger.error({ err, model: params.model }, 'OpenAI completion failed');
      throw new AppError(
        502,
        'LLM_PROVIDER_ERROR',
        'Failed to generate structured response from OpenAI.',
      );
    }
  }

  public async generateStructured<TSchema extends z.ZodType>(
    request: LlmStructuredRequest<TSchema>,
  ): Promise<LlmStructuredResult<z.infer<TSchema>>> {
    const model = this.resolveModel(request.modelTier);
    const jsonSchema = toStrictJsonSchema(request.schema);
    const temperature = request.temperature ?? 0.2;
    const startedAt = Date.now();
    // One deadline covers the call, the SDK retry, and the repair retry, so a fallback still fits the proxy timeout.
    const signal = AbortSignal.timeout(env.OPENAI_TIMEOUT_MS);

    const baseMessages: ChatCompletionMessageParam[] = [
      { role: 'system', content: request.systemPrompt },
      { role: 'user', content: request.userPrompt },
    ];

    const firstAttempt = await this.executeCompletion({
      model,
      schemaName: request.schemaName,
      jsonSchema,
      messages: baseMessages,
      temperature,
      maxOutputTokens: request.maxOutputTokens,
      signal,
    });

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
          model,
          promptVersion: request.promptVersion,
          inputTokens: totalInputTokens,
          outputTokens: totalOutputTokens,
          startedAt,
          pricingTable: OPENAI_PRICING_USD,
        }),
      };
    }

    logger.warn(
      { model, schemaName: request.schemaName, error: firstValidation.errorSummary },
      'OpenAI structured output failed Zod validation; running single repair retry',
    );

    const repairMessages: ChatCompletionMessageParam[] = [
      ...baseMessages,
      { role: 'assistant', content: firstAttempt.rawContent },
      {
        role: 'user',
        content: `Your previous JSON failed schema validation: ${firstValidation.errorSummary}. Return corrected JSON matching the exact schema.`,
      },
    ];

    const repairAttempt = await this.executeCompletion({
      model,
      schemaName: request.schemaName,
      jsonSchema,
      messages: repairMessages,
      temperature: 0,
      maxOutputTokens: request.maxOutputTokens,
      signal,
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
        model,
        promptVersion: request.promptVersion,
        inputTokens: totalInputTokens,
        outputTokens: totalOutputTokens,
        startedAt,
        pricingTable: OPENAI_PRICING_USD,
      }),
    };
  }
}

export const openAiLlmProvider = new OpenAiLlmProvider();
