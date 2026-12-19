import { env } from '../../../shared/config/env.js';
import { geminiLlmProvider } from './gemini.adapter.js';
import { hybridLlmProvider } from './hybrid.provider.js';
import type { LlmProvider } from './llm-provider.interface.js';
import { mockE2eLlmProvider } from './mock-e2e.adapter.js';
import { openAiLlmProvider } from './openai.adapter.js';

export type SupportedLlmProvider = 'gemini' | 'openai' | 'hybrid';

/**
 * Resolve the active LLMProvider strategy from explicit override, non-prod E2E mock, or `env.LLM_PROVIDER`.
 */
export function getLlmProvider(override?: SupportedLlmProvider): LlmProvider {
  if (!override && env.E2E_MOCK_LLM && env.NODE_ENV !== 'production') {
    return mockE2eLlmProvider;
  }
  const target = override ?? env.LLM_PROVIDER;
  if (target === 'hybrid') return hybridLlmProvider;
  return target === 'openai' ? openAiLlmProvider : geminiLlmProvider;
}
