import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { AiServiceError } from './ai.errors';
import { hasJsonPayload, jsonCandidates, parseModelJson } from './ai.json';

const Schema = z.object({
  title: z.string(),
  count: z.number().int(),
});

describe('ai.json', () => {
  it('parses a plain JSON object', () => {
    expect(parseModelJson(Schema, '{"title":"Articles","count":2}')).toEqual({ title: 'Articles', count: 2 });
  });

  it('parses JSON wrapped in markdown fences', () => {
    const text = '```json\n{"title":"Articles","count":2}\n```';

    expect(parseModelJson(Schema, text)).toEqual({ title: 'Articles', count: 2 });
  });

  it('parses JSON surrounded by prose', () => {
    const text = 'Here is the test you asked for:\n{"title":"Articles","count":2}\nGood luck!';

    expect(parseModelJson(Schema, text)).toEqual({ title: 'Articles', count: 2 });
  });

  it('returns every candidate payload', () => {
    expect(jsonCandidates('```json\n{"a":1}\n```')).toEqual(['```json\n{"a":1}\n```', '{"a":1}']);
  });

  it('detects whether the answer contains valid JSON', () => {
    expect(hasJsonPayload('{"a":1}')).toBe(true);
    expect(hasJsonPayload('```json\n{"a":1}\n```')).toBe(true);
    expect(hasJsonPayload('{"a":')).toBe(false);
    expect(hasJsonPayload('I cannot help with that.')).toBe(false);
    expect(hasJsonPayload('')).toBe(false);
  });

  it('fails with invalid_output when the answer is not JSON', () => {
    try {
      parseModelJson(Schema, 'I cannot help with that.');
      throw new Error('expected a failure');
    } catch (error) {
      expect(error).toBeInstanceOf(AiServiceError);
      expect((error as AiServiceError).code).toBe('invalid_output');
      expect((error as AiServiceError).message).toBe('Model did not return valid JSON');
    }
  });

  it('fails with invalid_output when JSON does not match the schema', () => {
    try {
      parseModelJson(Schema, '{"title":"Articles","count":"two"}');
      throw new Error('expected a failure');
    } catch (error) {
      expect(error).toBeInstanceOf(AiServiceError);
      expect((error as AiServiceError).code).toBe('invalid_output');
      expect((error as AiServiceError).detail).toContain('count');
    }
  });
});
