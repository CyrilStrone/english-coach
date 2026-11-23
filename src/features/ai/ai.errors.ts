export const AI_ERROR_CODES = [
  'missing_config',
  'unauthorized',
  'not_found',
  'rate_limit',
  'network_cors',
  'timeout',
  'invalid_output',
  'structured_outputs_unsupported',
  'provider_error',
  'unknown',
] as const;

export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

export function asAiErrorCode(value: string): AiErrorCode {
  return AI_ERROR_CODES.includes(value as AiErrorCode) ? (value as AiErrorCode) : 'unknown';
}

export class AiServiceError extends Error {
  readonly code: AiErrorCode;
  readonly detail?: string;

  constructor(code: AiErrorCode, message: string, detail?: string) {
    super(message);
    this.name = 'AiServiceError';
    this.code = code;
    this.detail = detail;
  }
}

function readStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  if ('statusCode' in error && typeof error.statusCode === 'number') return error.statusCode;
  if ('status' in error && typeof error.status === 'number') return error.status;
  return null;
}

function errorText(error: unknown) {
  const parts: string[] = [];
  if (error instanceof Error) parts.push(error.message);
  if (error && typeof error === 'object') {
    for (const key of ['responseBody', 'body', 'data', 'text']) {
      const value = (error as Record<string, unknown>)[key];
      if (typeof value === 'string') parts.push(value);
    }
  }
  return parts.join(' ').toLowerCase();
}

/** True when the provider rejects the JSON schema response format itself. */
export function isResponseFormatUnsupported(error: unknown) {
  const text = errorText(error);

  return (
    (text.includes('response_format') || text.includes('json_schema')) &&
    (text.includes('unavailable') ||
      text.includes('not support') ||
      text.includes('unsupported') ||
      text.includes('not available'))
  );
}

export function normalizeAiError(error: unknown): AiServiceError {
  if (error instanceof AiServiceError) return error;

  if (error instanceof DOMException && error.name === 'AbortError') {
    return new AiServiceError('timeout', 'AI request timed out');
  }

  if (error instanceof TypeError) {
    return new AiServiceError('network_cors', error.message);
  }

  if (error instanceof Error && error.name === 'AbortError') {
    return new AiServiceError('timeout', error.message);
  }

  if (isResponseFormatUnsupported(error)) {
    return new AiServiceError(
      'structured_outputs_unsupported',
      'Provider does not support the JSON schema response format',
      errorText(error),
    );
  }

  const status = readStatus(error);
  const detail = error instanceof Error ? error.message : String(error);

  if (status === 401 || status === 403) {
    return new AiServiceError('unauthorized', 'Provider rejected the API key', detail);
  }
  if (status === 404) {
    return new AiServiceError('not_found', 'Model or endpoint was not found', detail);
  }
  if (status === 429) {
    return new AiServiceError('rate_limit', 'Provider rate limit reached', detail);
  }
  if (status !== null && status >= 500) {
    return new AiServiceError('provider_error', 'Provider returned an error', detail);
  }

  return new AiServiceError('unknown', error instanceof Error ? error.message : String(error), detail);
}
