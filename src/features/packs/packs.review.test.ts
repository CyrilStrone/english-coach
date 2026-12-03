import { describe, expect, it } from 'vitest';

import { isFirstReviewToday, isReviewDue, latestReviewForEntry, nextReview, sameLocalDay } from './packs.review';
import type { PackAttempt } from './packs.schema';

function attempt(id: string, reviewedAt: string, counted = true, entryId = 'topic'): PackAttempt {
  return {
    answers: [],
    completedAt: reviewedAt,
    correct: 1,
    entryId,
    evaluations: [],
    id,
    mode: 'test',
    packId: 'pack',
    review: {
      counted,
      dueAt: new Date(reviewedAt).toISOString(),
      ease: 2.5,
      intervalDays: 1,
      rating: 'good',
      reps: 1,
      reviewedAt,
    },
    score: 80,
    startedAt: reviewedAt,
    testSetKey: 'set',
    testSetTitle: { 'en-US': 'Set', 'ru-RU': 'Набор' },
    total: 1,
  };
}

describe('nextReview', () => {
  const now = new Date(2026, 11, 3, 10, 30);

  it('starts with one day after the first good review', () => {
    const review = nextReview(null, 'good', now);

    expect(review.intervalDays).toBe(1);
    expect(review.reps).toBe(1);
    expect(review.ease).toBe(2.5);
    expect(new Date(review.dueAt).getDate()).toBe(4);
  });

  it('moves to six days on the second pass', () => {
    const first = nextReview(null, 'good', now);
    const second = nextReview(first, 'good', now);

    expect(second.intervalDays).toBe(6);
    expect(second.reps).toBe(2);
  });

  it('gives a four-day first interval for easy', () => {
    const review = nextReview(null, 'easy', now);

    expect(review.intervalDays).toBe(4);
    expect(review.reps).toBe(1);
    expect(review.ease).toBe(2.65);
  });

  it('grows by ease and applies hard and easy modifiers', () => {
    const review = nextReview({ ease: 2.5, intervalDays: 6, reps: 2 }, 'good', now);
    expect(review.intervalDays).toBe(15);

    const hard = nextReview({ ease: 2.5, intervalDays: 10, reps: 3 }, 'hard', now);
    expect(hard.intervalDays).toBe(12);
    expect(hard.ease).toBe(2.35);

    const easy = nextReview({ ease: 2.5, intervalDays: 10, reps: 3 }, 'easy', now);
    expect(easy.intervalDays).toBe(33);
    expect(easy.ease).toBe(2.65);
  });

  it('resets the interval and lowers ease on again', () => {
    const review = nextReview({ ease: 2.5, intervalDays: 20, reps: 5 }, 'again', now);

    expect(review.intervalDays).toBe(1);
    expect(review.reps).toBe(0);
    expect(review.ease).toBe(2.3);
  });

  it('never drops ease below 1.3', () => {
    const review = nextReview({ ease: 1.35, intervalDays: 4, reps: 2 }, 'again', now);
    expect(review.ease).toBe(1.3);
  });
});

describe('review history', () => {
  it('uses the latest counted review for the topic', () => {
    const attempts = [
      attempt('old', '2026-12-01T10:00:00.000Z'),
      attempt('new', '2026-12-03T10:00:00.000Z'),
      attempt('extra', '2026-12-03T11:00:00.000Z', false),
    ];

    expect(latestReviewForEntry(attempts, 'topic')?.reviewedAt).toBe(attempts[1].review?.reviewedAt);
  });

  it('counts only the first rated review of the day', () => {
    const now = new Date(2026, 11, 3, 12);
    const attempts = [attempt('today', '2026-12-03T10:00:00.000Z')];

    expect(isFirstReviewToday([], 'topic', now)).toBe(true);
    expect(isFirstReviewToday(attempts, 'topic', now)).toBe(false);
    expect(isFirstReviewToday(attempts, 'topic', now, 'today')).toBe(true);
  });

  it('ignores extra reviews when deciding the first one', () => {
    const now = new Date(2026, 11, 3, 12);
    const attempts = [attempt('extra', '2026-12-03T10:00:00.000Z', false)];

    expect(isFirstReviewToday(attempts, 'topic', now)).toBe(true);
  });

  it('marks a review due when its day has arrived', () => {
    const review = {
      counted: true,
      dueAt: new Date(2026, 11, 3).toISOString(),
      ease: 2.5,
      intervalDays: 1,
      rating: 'good' as const,
      reps: 1,
      reviewedAt: new Date(2026, 11, 2).toISOString(),
    };

    expect(isReviewDue(review, new Date(2026, 11, 3, 9))).toBe(true);
    expect(isReviewDue(review, new Date(2026, 11, 2, 23))).toBe(false);
    expect(isReviewDue(null)).toBe(false);
  });

  it('compares local calendar days', () => {
    expect(sameLocalDay(new Date(2026, 11, 3, 0, 1), new Date(2026, 11, 3, 23, 59))).toBe(true);
    expect(sameLocalDay(new Date(2026, 11, 3, 23, 59), new Date(2026, 11, 4, 0, 1))).toBe(false);
  });
});
