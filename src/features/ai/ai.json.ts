import { z } from 'zod';

import { AiServiceError } from './ai.errors';

const MAX_DETAIL_LENGTH = 4000;

/**
 * Models wrap JSON in markdown fences or add a sentence around it.
 * Every plausible payload is returned so the parser can try them in order.
 */
export function jsonCandidates(text: string) {
  const trimmed = text.trim();
  const candidates = new Set<string>();

  if (trimmed) candidates.add(trimmed);

  for (const match of trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) {
    const body = match[1]?.trim();
    if (body) candidates.add(body);
  }

  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start) {
    const body = trimmed.slice(start, end + 1);
    if (body !== trimmed) candidates.add(body);
  }

  return [...candidates];
}

/** True when the answer contains at least one syntactically valid JSON payload. */
export function hasJsonPayload(text: string) {
  return jsonCandidates(text).some((candidate) => {
    try {
      JSON.parse(candidate);
      return true;
    } catch {
      return false;
    }
  });
}

/** Parses a model answer that should contain a single JSON object. */
export function parseModelJson<TSchema extends z.ZodType>(schema: TSchema, text: string): z.infer<TSchema> {
  let schemaIssue: string | null = null;

  for (const candidate of jsonCandidates(text)) {
    let value: unknown;

    try {
      value = JSON.parse(candidate);
    } catch {
      continue;
    }

    const parsed = schema.safeParse(value);
    if (parsed.success) return parsed.data;
    schemaIssue ??= parsed.error.message;
  }

  throw new AiServiceError(
    'invalid_output',
    schemaIssue ? 'Model returned JSON that does not match the schema' : 'Model did not return valid JSON',
    (schemaIssue ?? text.trim()).slice(0, MAX_DETAIL_LENGTH),
  );
}
