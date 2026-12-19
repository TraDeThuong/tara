import type { z } from 'zod';
import { AppError } from '../../../shared/errors/app-error.js';
import { logger } from '../../../shared/logging/logger.js';
import { geminiLlmProvider } from './gemini.adapter.js';
import type {
  LlmModelTier,
  LlmProvider,
  LlmStructuredRequest,
  LlmStructuredResult,
  LlmTask,
} from './llm-provider.interface.js';
import { openAiLlmProvider } from './openai.adapter.js';

export interface RoutableLlmProvider extends LlmProvider {
  resolveModel(tier: LlmModelTier | undefined): string;
}

/** Tasks routed to Gemini first; every other task goes to OpenAI first (`DEC-065`). */
const GEMINI_FIRST_TASKS: ReadonlySet<LlmTask> = new Set<LlmTask>(['JD_STRUCTURING']);

/**
 * Routes each task to the provider that suits it and falls back to the other one on any LLM error.
 * Gemini always uses its fast model here: the primary one is too slow to finish reliably.
 */
export class HybridLlmProvider implements LlmProvider {
  public readonly providerName = 'hybrid';

  public constructor(
    private readonly openai: RoutableLlmProvider = openAiLlmProvider,
    private readonly gemini: RoutableLlmProvider = geminiLlmProvider,
  ) {}

  public async generateStructured<TSchema extends z.ZodType>(
    request: LlmStructuredRequest<TSchema>,
  ): Promise<LlmStructuredResult<z.infer<TSchema>>> {
    const openaiRoute = { provider: this.openai, request };
    const geminiRoute = {
      provider: this.gemini,
      request: { ...request, modelTier: 'fast' as const },
    };
    const [first, second] = GEMINI_FIRST_TASKS.has(request.task)
      ? [geminiRoute, openaiRoute]
      : [openaiRoute, geminiRoute];

    try {
      return await first.provider.generateStructured(first.request);
    } catch (err) {
      if (!(err instanceof AppError) || !err.code.startsWith('LLM_')) throw err;
      const fallbackFromModel = first.provider.resolveModel(first.request.modelTier);
      logger.warn(
        {
          task: request.task,
          fallbackFromModel,
          fallbackProvider: second.provider.providerName,
          reason: err.code,
        },
        'LLM provider failed; falling back to the other provider',
      );
      const result = await second.provider.generateStructured(second.request);
      return { ...result, usage: { ...result.usage, fallbackFromModel } };
    }
  }
}

export const hybridLlmProvider = new HybridLlmProvider();
