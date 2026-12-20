import { env } from '../../../shared/config/env.js';
import { traceLlmCall } from '../../../shared/observability/llm-tracing.js';
import { geminiLlmProvider } from './gemini.adapter.js';
import { hybridLlmProvider } from './hybrid.provider.js';
import type { LlmProvider } from './llm-provider.interface.js';
import { mockE2eLlmProvider } from './mock-e2e.adapter.js';
import { openAiLlmProvider } from './openai.adapter.js';

export type SupportedLlmProvider = 'gemini' | 'openai' | 'hybrid';

/** Trace every call in one place, so no business module has to know about tracing. */
export function withTracing(provider: LlmProvider): LlmProvider {
  return {
    providerName: provider.providerName,
    generateStructured: (request) =>
      traceLlmCall(
        {
          task: request.task,
          promptVersion: request.promptVersion,
          modelTier: request.modelTier ?? 'primary',
        },
        () => provider.generateStructured(request),
      ),
  };
}

/**
 * Resolve the active LLMProvider strategy from explicit override, non-prod E2E mock, or `env.LLM_PROVIDER`.
 */
export function getLlmProvider(override?: SupportedLlmProvider): LlmProvider {
  if (!override && env.E2E_MOCK_LLM && env.NODE_ENV !== 'production') {
    return mockE2eLlmProvider;
  }
  const target = override ?? env.LLM_PROVIDER;
  if (target === 'hybrid') return withTracing(hybridLlmProvider);
  return withTracing(target === 'openai' ? openAiLlmProvider : geminiLlmProvider);
}
