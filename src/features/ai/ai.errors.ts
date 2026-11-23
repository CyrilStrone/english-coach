export const AI_ERROR_CODES = [
  'missing_config',
  'unauthorized',
  'not_found',
  'rate_limit',
  'network_cors',
  'timeout',
  'invalid_output',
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
