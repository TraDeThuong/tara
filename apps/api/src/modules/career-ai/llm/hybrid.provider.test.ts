import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { z } from 'zod';
import { AppError } from '../../../shared/errors/app-error.js';
import { HybridLlmProvider, type RoutableLlmProvider } from './hybrid.provider.js';
import type { LlmStructuredRequest, LlmTask } from './llm-provider.interface.js';

const schema = z.object({ from: z.string() });

function fakeProvider(name: string, error?: Error) {
  const tiers: Array<string | undefined> = [];
  const provider: RoutableLlmProvider = {
    providerName: name,
    resolveModel: (tier) => `${name}-${tier}`,
    async generateStructured(request) {
      tiers.push(request.modelTier);
      if (error) throw error;
      return {
        data: request.schema.parse({ from: name }) as z.infer<typeof request.schema>,
        usage: {
          provider: name,
          model: `${name}-${request.modelTier}`,
          promptVersion: request.promptVersion,
          inputTokens: 1,
          outputTokens: 1,
          latencyMs: 1,
          estimatedCostUsd: 0,
        },
      };
    },
  };
  return { provider, tiers };
}

function request(task: LlmTask): LlmStructuredRequest<typeof schema> {
  return {
    task,
    schemaName: 'Test',
    schema,
    systemPrompt: 's',
    userPrompt: 'u',
    promptVersion: 'v1',
    modelTier: 'primary',
  };
}

describe('HybridLlmProvider', () => {
  it('routes each task to its first-choice provider', async () => {
    const expected: Record<LlmTask, string> = {
      JD_STRUCTURING: 'gemini',
      PORTFOLIO_INSIGHTS: 'openai',
      COMPATIBILITY_ANALYSIS: 'openai',
      TAILORED_CV: 'openai',
      PROFILE_DIGEST: 'openai',
    };
    const hybrid = new HybridLlmProvider(
      fakeProvider('openai').provider,
      fakeProvider('gemini').provider,
    );
    for (const [task, provider] of Object.entries(expected)) {
      const result = await hybrid.generateStructured(request(task as LlmTask));
      assert.equal(result.usage.provider, provider, task);
      assert.equal(result.usage.fallbackFromModel, undefined);
    }
  });

  it('falls back to the fast Gemini model and labels the result when OpenAI fails', async () => {
    const gemini = fakeProvider('gemini');
    const hybrid = new HybridLlmProvider(
      fakeProvider('openai', new AppError(429, 'LLM_RATE_LIMITED', 'no credit')).provider,
      gemini.provider,
    );
    const result = await hybrid.generateStructured(request('COMPATIBILITY_ANALYSIS'));
    assert.equal(result.data.from, 'gemini');
    assert.deepEqual(gemini.tiers, ['fast']);
    assert.equal(result.usage.fallbackFromModel, 'openai-primary');
  });

  it('falls back to OpenAI when Gemini fails on a Gemini-first task', async () => {
    const hybrid = new HybridLlmProvider(
      fakeProvider('openai').provider,
      fakeProvider('gemini', new AppError(503, 'LLM_OVERLOADED', 'busy')).provider,
    );
    const result = await hybrid.generateStructured(request('JD_STRUCTURING'));
    assert.equal(result.data.from, 'openai');
    assert.equal(result.usage.fallbackFromModel, 'gemini-fast');
  });

  it('does not hide non-LLM errors and surfaces the second failure', async () => {
    const gemini = fakeProvider('gemini', new AppError(504, 'LLM_TIMEOUT', 'slow'));
    const bug = new HybridLlmProvider(
      fakeProvider('openai', new TypeError('bug')).provider,
      gemini.provider,
    );
    await assert.rejects(bug.generateStructured(request('TAILORED_CV')), TypeError);
    assert.equal(gemini.tiers.length, 0);

    const bothDown = new HybridLlmProvider(
      fakeProvider('openai', new AppError(503, 'LLM_OVERLOADED', 'busy')).provider,
      gemini.provider,
    );
    await assert.rejects(
      bothDown.generateStructured(request('TAILORED_CV')),
      (err: unknown) => err instanceof AppError && err.code === 'LLM_TIMEOUT',
    );
  });
});
