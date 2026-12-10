import { env } from '../../../shared/config/env.js';
import { geminiLlmProvider } from './gemini.adapter.js';
import type { LlmProvider } from './llm-provider.interface.js';
import { openAiLlmProvider } from './openai.adapter.js';

export type SupportedLlmProvider = 'gemini' | 'openai';

/**
 * Resolve the active LLMProvider strategy from explicit override or `env.LLM_PROVIDER`.
 */
export function getLlmProvider(override?: SupportedLlmProvider): LlmProvider {
  const target = override ?? env.LLM_PROVIDER;
  return target === 'openai' ? openAiLlmProvider : geminiLlmProvider;
}
