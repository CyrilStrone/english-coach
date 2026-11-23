import type { Attempt } from '@local/features/tests/test.schema';

export const MASTERY_ALPHA_MIN = 0.2;
export const MASTERY_ALPHA_MAX = 0.6;

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/**
 * Weight of the newest attempt. Early attempts move the estimate a lot, later
 * attempts only nudge it, so one noisy test cannot rewrite a long history.
 */
export function getMasteryAlpha(previousAttempts = 0) {
  return clamp(1 / (previousAttempts + 1), MASTERY_ALPHA_MIN, MASTERY_ALPHA_MAX);
}

export const SECTION_WEIGHTS = {
  writing: 0.6,
  cloze: 0.4,
} as const;

export function calculateAttemptScore(
  writingScore: number,
  clozeScore: number,
  weights: { writing: number; cloze: number } = SECTION_WEIGHTS,
) {
  const totalWeight = weights.writing + weights.cloze;
  if (totalWeight <= 0) return Math.round((writingScore + clozeScore) / 2);

  return Math.round((writingScore * weights.writing + clozeScore * weights.cloze) / totalWeight);
}

export function calculateMastery(previousMastery: number | null, attemptScore: number, previousAttempts = 0) {
  if (previousMastery === null) return clamp(Math.round(attemptScore), 0, 100);

  const alpha = getMasteryAlpha(previousAttempts);
  return clamp(Math.round(previousMastery * (1 - alpha) + attemptScore * alpha), 0, 100);
}

export type MasteryConfidence = 'none' | 'low' | 'medium' | 'high';

/** How much evidence stands behind the mastery number. */
export function getMasteryConfidence(attemptCount: number): MasteryConfidence {
  if (attemptCount <= 0) return 'none';
  if (attemptCount === 1) return 'low';
  if (attemptCount <= 3) return 'medium';
  return 'high';
}

export function getReviewRange(mastery: number): { min: number; max: number } {
  if (mastery >= 90) return { min: 14, max: 30 };
  if (mastery >= 80) return { min: 7, max: 14 };
  if (mastery >= 65) return { min: 4, max: 7 };
  if (mastery >= 50) return { min: 2, max: 4 };
  return { min: 1, max: 2 };
}

export function calculateReviewDays(input: { mastery: number; aiSuggestion: number | null; recentScores: number[] }) {
  const range = getReviewRange(input.mastery);
  const suggestion = Number.isFinite(input.aiSuggestion) ? Math.round(input.aiSuggestion ?? 0) : null;
  const base = suggestion === null ? Math.round((range.min + range.max) / 2) : clamp(suggestion, range.min, range.max);

  const lastThree = input.recentScores.slice(-3);
  const mastered = input.mastery >= 90 && lastThree.length === 3 && lastThree.every((score) => score >= 85);

  if (mastered) return 30;

  return clamp(base, range.min, range.max);
}

export function calculateNextReviewAt(now: Date, reviewDays: number) {
  const next = new Date(now);
  next.setDate(next.getDate() + reviewDays);
  return next.toISOString();
}

export function sortAttemptsByCompletion(attempts: Attempt[]) {
  return [...attempts].sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());
}

export function getLatestTopicAttempt(attempts: Attempt[], topicId: string) {
  const topicAttempts = sortAttemptsByCompletion(attempts.filter((attempt) => attempt.topicId === topicId));
  return topicAttempts.at(-1) ?? null;
}

export function getTopicMastery(attempts: Attempt[], topicId: string) {
  return getLatestTopicAttempt(attempts, topicId)?.masteryAfter ?? null;
}

export function getOverallMastery(attempts: Attempt[], topicIds: string[]) {
  const values = topicIds
    .map((topicId) => getTopicMastery(attempts, topicId))
    .filter((value): value is number => value !== null);

  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

export type MasteryBand = 'new' | 'needs_review' | 'developing' | 'good' | 'strong' | 'mastered';

export function getMasteryBand(mastery: number | null): MasteryBand {
  if (mastery === null) return 'new';
  if (mastery >= 90) return 'mastered';
  if (mastery >= 80) return 'strong';
  if (mastery >= 65) return 'good';
  if (mastery >= 50) return 'developing';
  return 'needs_review';
}

export function isReviewDue(nextReviewAt: string | null | undefined, now = new Date()) {
  if (!nextReviewAt) return false;
  return new Date(nextReviewAt).getTime() <= now.getTime();
}
