import { describe, expect, it } from 'vitest';

import { isResponseFormatUnsupported, normalizeAiError } from './ai.errors';

describe('ai.errors', () => {
  it('recognizes an unsupported response_format error', () => {
    const error = new Error('This response_format type is unavailable now (request_id: abc)');

    expect(isResponseFormatUnsupported(error)).toBe(true);
    expect(normalizeAiError(error).code).toBe('structured_outputs_unsupported');
  });

  it('recognizes an unsupported json_schema error', () => {
    expect(isResponseFormatUnsupported(new Error('json_schema is not supported by this model'))).toBe(true);
  });

  it('does not treat unrelated provider errors as a response format problem', () => {
    const error = new Error('The model is overloaded');

    expect(isResponseFormatUnsupported(error)).toBe(false);
    expect(normalizeAiError(error).code).toBe('unknown');
  });
});
