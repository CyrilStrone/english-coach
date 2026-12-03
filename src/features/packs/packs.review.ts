import type { PackAttempt, PackReview, ReviewRating } from './packs.schema';

const DEFAULT_EASE = 2.5;
const MIN_EASE = 1.3;
const MAX_EASE = 5;

type ScheduleState = Pick<PackReview, 'ease' | 'intervalDays' | 'reps'>;

export interface ReviewSchedule {
  ease: number;
  intervalDays: number;
  reps: number;
  dueAt: string;
  reviewedAt: string;
}

function clampEase(value: number) {
  return Math.min(MAX_EASE, Math.max(MIN_EASE, Number(value.toFixed(2))));
}

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function localDayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function sameLocalDay(a: Date, b: Date) {
  return localDayKey(a) === localDayKey(b);
}

/**
 * Anki-like SM-2 step. Days are the unit: the first pass waits one day, the
 * second six, then the interval grows by the ease factor.
 */
export function nextReview(previous: ScheduleState | null, rating: ReviewRating, now = new Date()): ReviewSchedule {
  const ease = previous?.ease ?? DEFAULT_EASE;
  const interval = previous?.intervalDays ?? 0;
  const reps = previous?.reps ?? 0;

  let nextEase = ease;
  let nextInterval: number;
  let nextReps: number;

  if (rating === 'again') {
    nextEase = ease - 0.2;
    nextInterval = 1;
    nextReps = 0;
  } else if (rating === 'hard') {
    nextEase = ease - 0.15;
    nextInterval = interval > 0 ? Math.max(1, Math.round(interval * 1.2)) : 1;
    nextReps = reps + 1;
  } else {
    const base = reps === 0 ? 1 : reps === 1 ? 6 : Math.max(1, Math.round(interval * ease));
    nextEase = rating === 'easy' ? ease + 0.15 : ease;
    nextInterval = rating === 'easy' ? Math.max(reps === 0 ? 4 : 1, Math.round(base * 1.3)) : base;
    nextReps = reps + 1;
  }

  return {
    dueAt: addDays(startOfLocalDay(now), nextInterval).toISOString(),
    ease: clampEase(nextEase),
    intervalDays: nextInterval,
    reps: nextReps,
    reviewedAt: now.toISOString(),
  };
}

type ReviewedAttempt = PackAttempt & { review: PackReview };

function countedAttempts(attempts: PackAttempt[], entryId: string): ReviewedAttempt[] {
  return attempts
    .filter((attempt): attempt is ReviewedAttempt => attempt.entryId === entryId && Boolean(attempt.review?.counted))
    .sort((a, b) => new Date(b.review.reviewedAt).getTime() - new Date(a.review.reviewedAt).getTime());
}

/** The counted review that currently owns the topic schedule. */
export function latestReviewForEntry(
  attempts: PackAttempt[],
  entryId: string,
  excludeAttemptId?: string,
): PackReview | null {
  return countedAttempts(attempts, entryId).find((attempt) => attempt.id !== excludeAttemptId)?.review ?? null;
}

/**
 * The first rated review of the local day counts. Changing the rating on the
 * same attempt still counts, so it is excluded from the "already reviewed" check.
 */
export function isFirstReviewToday(
  attempts: PackAttempt[],
  entryId: string,
  now = new Date(),
  currentAttemptId?: string,
) {
  return !countedAttempts(attempts, entryId).some(
    (attempt) => attempt.id !== currentAttemptId && sameLocalDay(new Date(attempt.review.reviewedAt), now),
  );
}

export function isReviewDue(review: PackReview | null | undefined, now = new Date()) {
  return Boolean(review && new Date(review.dueAt) <= now);
}
