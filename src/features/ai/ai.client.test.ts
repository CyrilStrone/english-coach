/// <reference types="node" />

import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { type AiProviderConfig, callStructured } from './ai.client';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

const Schema = z.object({
  title: z.string(),
  count: z.number().int(),
});

const baseConfig: AiProviderConfig = {
  baseUrl: '',
  model: 'test-model',
  temperature: 0.8,
  maxOutputTokens: 4000,
  supportsStructuredOutputs: true,
  providerLabel: 'Test',
};

interface MockAnswer {
  content: string;
  finishReason: string;
  reasoning?: string;
}

interface MockProvider {
  baseUrl: string;
  bodies: Array<Record<string, unknown>>;
  close: () => Promise<void>;
}

/** Minimal OpenAI-compatible chat completions endpoint. */
async function startProvider(answers: MockAnswer[]): Promise<MockProvider> {
  const bodies: Array<Record<string, unknown>> = [];
  let index = 0;

  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    let raw = '';
    request.on('data', (chunk) => {
      raw += chunk;
    });
    request.on('end', () => {
      bodies.push(JSON.parse(raw) as Record<string, unknown>);
      const answer = answers[index] ?? answers[answers.length - 1];
      index += 1;

      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(
        JSON.stringify({
          id: 'chatcmpl-test',
          object: 'chat.completion',
          created: 1,
          model: 'test-model',
          choices: [
            {
              index: 0,
              message: {
                role: 'assistant',
                content: answer.content,
                ...(answer.reasoning ? { reasoning_content: answer.reasoning } : {}),
              },
              finish_reason: answer.finishReason,
            },
          ],
          usage: { prompt_tokens: 10, completion_tokens: 100, total_tokens: 110 },
        }),
      );
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}/v1`,
    bodies,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

describe('ai.client.callStructured', () => {
  const providers: MockProvider[] = [];

  afterEach(async () => {
    await Promise.all(providers.splice(0).map((provider) => provider.close()));
  });

  async function serve(answers: MockAnswer[]) {
    const provider = await startProvider(answers);
    providers.push(provider);
    return provider;
  }

  function request(provider: MockProvider) {
    return callStructured({
      apiKey: 'test-key',
      config: { ...baseConfig, baseUrl: provider.baseUrl },
      prompt: 'Create a test',
      schema: Schema,
      schemaName: 'Test',
      system: 'You author tests',
    });
  }

  it('raises the output budget when a reasoning model spends all of it on thinking', async () => {
    const provider = await serve([
      { content: '', finishReason: 'length', reasoning: 'Let me plan the whole test first...' },
      { content: JSON.stringify({ title: 'Escalated', count: 1 }), finishReason: 'stop' },
    ]);

    await expect(request(provider)).resolves.toEqual({ title: 'Escalated', count: 1 });

    expect(provider.bodies).toHaveLength(2);
    expect(provider.bodies[0]?.max_tokens).toBe(4000);
    expect(provider.bodies[1]?.max_tokens).toBe(8000);
  });

  it('accepts JSON wrapped in markdown fences', async () => {
    const provider = await serve([{ content: '```json\n{"title":"Fenced","count":2}\n```', finishReason: 'stop' }]);

    await expect(request(provider)).resolves.toEqual({ title: 'Fenced', count: 2 });
  });

  it('retries without the JSON schema when the provider answers with empty text', async () => {
    const provider = await serve([
      { content: '', finishReason: 'stop' },
      { content: JSON.stringify({ title: 'Prompt only', count: 3 }), finishReason: 'stop' },
    ]);

    await expect(request(provider)).resolves.toEqual({ title: 'Prompt only', count: 3 });

    expect(provider.bodies).toHaveLength(2);
    expect(provider.bodies[0]).toHaveProperty('response_format');
    expect(provider.bodies[1]).not.toHaveProperty('response_format');
  });

  it('raises the budget when the answer is cut off mid-JSON', async () => {
    const provider = await serve([
      { content: '{"title":"Cut off","count"', finishReason: 'length' },
      { content: JSON.stringify({ title: 'Complete', count: 4 }), finishReason: 'stop' },
    ]);

    await expect(request(provider)).resolves.toEqual({ title: 'Complete', count: 4 });

    expect(provider.bodies.map((body) => body.max_tokens)).toEqual([4000, 8000]);
  });

  it('reports an actionable error when every budget is spent on thinking', async () => {
    const provider = await serve([{ content: '', finishReason: 'length', reasoning: 'Still thinking...' }]);

    await expect(request(provider)).rejects.toMatchObject({
      code: 'invalid_output',
      detail: expect.stringContaining('finish reason: length'),
    });

    expect(provider.bodies).toHaveLength(4);
    expect(provider.bodies.map((body) => body.max_tokens)).toEqual([4000, 8000, 16000, 32000]);
  });
});
