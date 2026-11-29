import { z } from 'zod';

import { AiServiceError, isResponseFormatUnsupported, normalizeAiError } from './ai.errors';
import { hasJsonPayload, parseModelJson } from './ai.json';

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

interface ModelResponse {
  text: string;
  finishReason: string;
  rawFinishReason?: string;
  reasoningText?: string;
}

const REQUEST_TIMEOUT_MS = 180_000;
/** Matches the upper bound of `maxOutputTokens` in the settings schema. */
const MAX_OUTPUT_TOKENS = 32_000;
/** First budget used when a reasoning model burns the configured limit on thinking. */
const ESCALATED_OUTPUT_TOKENS = 8_000;

/**
 * The provider answered without any text, so there is nothing to parse.
 * Some providers return an empty message when they reject or ignore the
 * requested response format, so this must stay distinguishable from a
 * response that simply failed schema validation.
 */
class EmptyModelOutputError extends Error {
  readonly response: ModelResponse;

  constructor(response: ModelResponse) {
    super('The model returned no text');
    this.name = 'EmptyModelOutputError';
    this.response = response;
  }
}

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
  const modelKey = `${options.config.baseUrl}|${options.config.model}`;
  const useJsonFallback = !options.config.supportsStructuredOutputs || jsonOnlyProviders.has(modelKey);

  let config = options.config;

  for (;;) {
    try {
      if (useJsonFallback) return await generateWithJsonMode({ ...options, config });
      return await generateWithStructuredMode({ ...options, config }, modelKey);
    } catch (error) {
      /**
       * Reasoning models spend this budget on thinking, so a large task can
       * finish with `length` before the answer even starts. Retrying with a
       * higher limit is the only way to get an answer out of them.
       */
      const escalated = error instanceof EmptyModelOutputError && error.response.finishReason === 'length';
      const nextConfig = escalated ? escalateOutputTokens(config) : null;

      if (!nextConfig) throw toServiceError(error);
      config = nextConfig;
    }
  }
}

function escalateOutputTokens(config: AiProviderConfig): AiProviderConfig | null {
  const next = Math.min(MAX_OUTPUT_TOKENS, Math.max(config.maxOutputTokens * 2, ESCALATED_OUTPUT_TOKENS));
  if (next <= config.maxOutputTokens) return null;

  return { ...config, maxOutputTokens: next };
}

async function generateWithStructuredMode<TSchema extends z.ZodType>(
  options: CallOptions & { schema: TSchema; schemaName: string },
  modelKey: string,
): Promise<z.infer<TSchema>> {
  try {
    return await generateWithStructuredOutput(options);
  } catch (error) {
    if (error instanceof AiServiceError) throw error;

    if (isResponseFormatUnsupported(error)) {
      jsonOnlyProviders.add(modelKey);
      return generateWithJsonMode(options);
    }

    /**
     * An empty answer with any other finish reason usually means the provider
     * silently ignored the JSON schema, so retry with the schema in the prompt.
     */
    if (error instanceof EmptyModelOutputError) {
      if (error.response.finishReason === 'length') throw error;
      return generateWithJsonMode(options);
    }

    throw error;
  }
}

/** Providers that already rejected json_schema in this session. */
const jsonOnlyProviders = new Set<string>();

function describeEmptyOutput(response: ModelResponse) {
  const reason = response.rawFinishReason || response.finishReason || 'unknown';
  const parts = [`finish reason: ${reason}`];

  if (response.finishReason === 'length') {
    parts.push(
      response.text.trim()
        ? 'the answer was cut off by the max output tokens budget'
        : 'the whole max output tokens budget was used before any answer text',
    );
    parts.push('reasoning models count thinking tokens here, so raise the output limit or pick a non-reasoning model');
  }
  if (response.finishReason === 'content-filter') parts.push('the provider filtered the answer');
  if (response.finishReason === 'tool-calls') parts.push('the model answered with a tool call instead of text');
  if (response.reasoningText?.trim()) parts.push('the model returned reasoning text but no answer text');
  if (response.finishReason === 'other' || response.finishReason === 'unknown') {
    parts.push('the provider reported an unsupported finish reason');
  }

  return parts.join('; ');
}

function toServiceError(error: unknown): AiServiceError {
  if (error instanceof AiServiceError) return error;

  if (error instanceof EmptyModelOutputError) {
    return new AiServiceError('invalid_output', error.message, describeEmptyOutput(error.response));
  }

  if (error && typeof error === 'object' && 'text' in error) {
    const text = typeof (error as { text?: unknown }).text === 'string' ? (error as { text: string }).text : '';
    const message = error instanceof Error ? error.message : 'Model returned invalid structured output';
    return new AiServiceError('invalid_output', message, text.slice(0, 4000));
  }

  return normalizeAiError(error);
}

function toModelResponse(result: {
  text: string;
  finishReason: string;
  rawFinishReason?: string;
  finalStep?: { reasoningText?: string };
}): ModelResponse {
  return {
    text: result.text,
    finishReason: result.finishReason,
    rawFinishReason: result.rawFinishReason,
    reasoningText: result.finalStep?.reasoningText,
  };
}

function readOutput(result: object): unknown {
  try {
    return (result as { output?: unknown }).output;
  } catch {
    return undefined;
  }
}

function isNoObjectGeneratedError(error: unknown): error is { text?: string; finishReason?: string } {
  if (!error || typeof error !== 'object' || !('name' in error)) return false;
  return (error as { name?: unknown }).name === 'AI_NoObjectGeneratedError';
}

async function generateWithStructuredOutput<TSchema extends z.ZodType>(
  options: CallOptions & { schema: TSchema; schemaName: string },
): Promise<z.infer<TSchema>> {
  const [{ generateText, Output }, model] = await Promise.all([
    import('ai'),
    createModel(options.config, options.apiKey),
  ]);

  let response: ModelResponse;

  try {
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

    response = toModelResponse(result);

    const output = readOutput(result);
    if (output !== undefined) {
      const parsed = options.schema.safeParse(output);
      if (parsed.success) return parsed.data;

      throw new AiServiceError(
        'invalid_output',
        'Model returned JSON that does not match the schema',
        parsed.error.message,
      );
    }
  } catch (error) {
    if (error instanceof AiServiceError) throw error;

    if (isNoObjectGeneratedError(error)) {
      const text = typeof error.text === 'string' ? error.text : '';
      const finishReason = error.finishReason ?? 'unknown';

      // A truncated answer needs a bigger budget, not a schema repair.
      if (finishReason === 'length' && !hasJsonPayload(text)) {
        throw new EmptyModelOutputError({ text, finishReason });
      }
      if (text.trim()) return parseModelJson(options.schema, text);

      throw new EmptyModelOutputError({ text: '', finishReason });
    }

    throw error;
  }

  if (!response.text.trim()) throw new EmptyModelOutputError(response);
  return parseModelJson(options.schema, response.text);
}

/**
 * Fallback for providers without json_schema support: ask for JSON only,
 * send the schema inside the prompt, and validate the result locally.
 */
async function generateWithJsonMode<TSchema extends z.ZodType>(
  options: CallOptions & { schema: TSchema; schemaName: string },
): Promise<z.infer<TSchema>> {
  const [{ generateText }, model] = await Promise.all([import('ai'), createModel(options.config, options.apiKey)]);
  const jsonSchema = z.toJSONSchema(options.schema);

  const result = await generateText({
    model,
    system: `${options.system} Return only a raw JSON object that conforms to the JSON Schema in the user message. Do not wrap it in markdown fences.`,
    prompt: `${options.prompt}\n\nReturn a JSON object that matches this JSON Schema exactly:\n${JSON.stringify(jsonSchema)}`,
    temperature: options.config.temperature,
    maxOutputTokens: options.config.maxOutputTokens,
    abortSignal: buildSignal(options.signal),
  });

  const response = toModelResponse(result);
  if (!response.text.trim()) throw new EmptyModelOutputError(response);
  if (response.finishReason === 'length' && !hasJsonPayload(response.text)) throw new EmptyModelOutputError(response);

  return parseModelJson(options.schema, response.text);
}

export async function testProviderConnection(options: CallOptions): Promise<{ text: string; latencyMs: number }> {
  const startedAt = performance.now();

  try {
    const [{ generateText }, model] = await Promise.all([import('ai'), createModel(options.config, options.apiKey)]);

    const result = await generateText({
      model,
      prompt: 'Reply with exactly: OK',
      temperature: 0,
      maxOutputTokens: 256,
      abortSignal: buildSignal(options.signal),
    });

    const response = toModelResponse(result);

    return {
      // A reasoning model may spend a tiny test budget on thinking only.
      text: response.text.trim() || 'OK',
      latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
    };
  } catch (error) {
    throw toServiceError(error);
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
