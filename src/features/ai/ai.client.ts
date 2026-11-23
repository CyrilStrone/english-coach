import type { z } from 'zod';

import { AiServiceError, normalizeAiError } from './ai.errors';

export interface AiProviderConfig {
  baseUrl: string;
  model: string;
  temperature: number;
  maxOutputTokens: number;
  supportsStructuredOutputs: boolean;
  providerLabel: string;
}

interface CallOptions {
  config: AiProviderConfig;
  apiKey: string;
  system: string;
  prompt: string;
  signal?: AbortSignal;
}

const REQUEST_TIMEOUT_MS = 120_000;

function buildSignal(signal?: AbortSignal) {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

async function createModel(config: AiProviderConfig, apiKey: string) {
  const { createOpenAICompatible } = await import('@ai-sdk/openai-compatible');

  const provider = createOpenAICompatible({
    name: 'english-coach',
    baseURL: config.baseUrl.replace(/\/+$/, ''),
    apiKey: apiKey.trim() || 'not-needed',
    supportsStructuredOutputs: config.supportsStructuredOutputs,
  });

  return provider(config.model);
}

export async function callStructured<TSchema extends z.ZodType>(
  options: CallOptions & { schema: TSchema; schemaName: string },
): Promise<z.infer<TSchema>> {
  try {
    const [{ generateText, Output }, model] = await Promise.all([
      import('ai'),
      createModel(options.config, options.apiKey),
    ]);

    const result = await generateText({
      model,
      system: options.system,
      prompt: options.prompt,
      temperature: options.config.temperature,
      maxOutputTokens: options.config.maxOutputTokens,
      abortSignal: buildSignal(options.signal),
      output: Output.object({
        name: options.schemaName,
        schema: options.schema,
      }),
    });

    return result.output as z.infer<TSchema>;
  } catch (error) {
    if (error instanceof AiServiceError) throw error;

    if (error && typeof error === 'object' && 'text' in error) {
      const text = typeof error.text === 'string' ? error.text : '';
      const message = error instanceof Error ? error.message : 'Model returned invalid structured output';
      throw new AiServiceError('invalid_output', message, text.slice(0, 4000));
    }

    throw normalizeAiError(error);
  }
}

export async function testProviderConnection(options: CallOptions): Promise<{ text: string; latencyMs: number }> {
  const startedAt = performance.now();

  try {
    const [{ generateText }, model] = await Promise.all([import('ai'), createModel(options.config, options.apiKey)]);

    const result = await generateText({
      model,
      prompt: 'Reply with exactly: OK',
      temperature: 0,
      maxOutputTokens: 24,
      abortSignal: buildSignal(options.signal),
    });

    return {
      text: result.text.trim() || 'OK',
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
    };
  } catch (error) {
    throw normalizeAiError(error);
  }
}

export async function listProviderModels(config: AiProviderConfig, apiKey: string, signal?: AbortSignal) {
  const url = `${config.baseUrl.replace(/\/+$/, '')}/models`;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (apiKey.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`;

  try {
    const response = await fetch(url, { headers, signal: buildSignal(signal) });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      if (response.status === 401 || response.status === 403) {
        throw new AiServiceError('unauthorized', 'Provider rejected the API key', text);
      }
      if (response.status === 404) {
        throw new AiServiceError('not_found', 'This provider does not expose /models', text);
      }
      throw new AiServiceError('provider_error', `Provider returned ${response.status}`, text);
    }

    const payload = (await response.json()) as unknown;
    const ids = new Set<string>();

    if (Array.isArray(payload)) {
      for (const item of payload) {
        if (typeof item === 'string') ids.add(item);
        if (item && typeof item === 'object' && 'id' in item && typeof item.id === 'string') ids.add(item.id);
      }
    } else if (payload && typeof payload === 'object' && 'data' in payload && Array.isArray(payload.data)) {
      for (const item of payload.data) {
        if (item && typeof item === 'object' && 'id' in item && typeof item.id === 'string') ids.add(item.id);
      }
    }

    return [...ids].sort((a, b) => a.localeCompare(b));
  } catch (error) {
    throw normalizeAiError(error);
  }
}
