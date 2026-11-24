import type { Attempt } from '@local/features/tests/test.schema';

import { describe, expect, it } from 'vitest';

import {
  calculateAttemptScore,
  calculateMastery,
  calculateNextReviewAt,
  calculateReviewDays,
  getMasteryAlpha,
  getMasteryConfidence,
  getReviewRange,
  getTopicMastery,
} from './scoring';

function attempt(id: string, topicId: string, totalScore: number, masteryAfter: number, completedAt: string): Attempt {
  return {
    id,
    testId: `test-${id}`,
    topicId,
    level: 'B1',
    startedAt: completedAt,
    completedAt,
    durationSec: 60,
    answers: { writing: {}, cloze: {} },
    clozeResult: { correct: 0, total: 0, score: 0, items: [] },
    writingResult: { score: totalScore, tasks: [] },
    totalScore,
    masteryBefore: null,
    masteryAfter,
    reviewDays: 1,
    nextReviewAt: completedAt,
    evaluation: { summary: '', strengths: [], improvements: [], language: 'ru-RU' },
    providerLabel: 'test',
    model: 'test',
  };
}

describe('scoring', () => {
  it('combines writing and cloze with the shared 60/40 weights', () => {
    expect(calculateAttemptScore(80, 100)).toBe(88);
    expect(calculateAttemptScore(50, 50)).toBe(50);
  });

  it('uses only the available section for single-type tests', () => {
    expect(calculateAttemptScore(80, 0, { writing: 0.6, cloze: 0 })).toBe(80);
    expect(calculateAttemptScore(0, 90, { writing: 0, cloze: 0.4 })).toBe(90);
  });

  it('moves mastery less as the attempt history grows', () => {
    expect(getMasteryAlpha(0)).toBe(0.6);
    expect(getMasteryAlpha(1)).toBe(0.5);
    expect(getMasteryAlpha(4)).toBe(0.2);
    expect(getMasteryAlpha(20)).toBe(0.2);

    expect(calculateMastery(null, 88)).toBe(88);
    expect(calculateMastery(88, 50, 1)).toBe(69);
    expect(calculateMastery(88, 50, 2)).toBe(75);
    expect(calculateMastery(0, 100, 4)).toBe(20);
  });

  it('reports how much evidence the mastery estimate has', () => {
    expect(getMasteryConfidence(0)).toBe('none');
    expect(getMasteryConfidence(1)).toBe('low');
    expect(getMasteryConfidence(2)).toBe('medium');
    expect(getMasteryConfidence(3)).toBe('medium');
    expect(getMasteryConfidence(4)).toBe('high');
  });

  it('uses score bands for review intervals', () => {
    expect(getReviewRange(30)).toEqual({ min: 1, max: 2 });
    expect(getReviewRange(55)).toEqual({ min: 2, max: 4 });
    expect(getReviewRange(70)).toEqual({ min: 4, max: 7 });
    expect(getReviewRange(85)).toEqual({ min: 7, max: 14 });
    expect(getReviewRange(95)).toEqual({ min: 14, max: 30 });
  });

  it('clamps the AI review suggestion to a safe band', () => {
    expect(calculateReviewDays({ mastery: 88, aiSuggestion: 7, recentScores: [] })).toBe(7);
    expect(calculateReviewDays({ mastery: 88, aiSuggestion: 30, recentScores: [] })).toBe(14);
    expect(calculateReviewDays({ mastery: 30, aiSuggestion: 30, recentScores: [] })).toBe(2);
  });

  it('marks three strong attempts as mastered', () => {
    expect(calculateReviewDays({ mastery: 95, aiSuggestion: 14, recentScores: [90, 90, 90] })).toBe(30);
  });

  it('calculates the next review date', () => {
    const next = calculateNextReviewAt(new Date('2026-01-01T00:00:00.000Z'), 7);
    expect(next.startsWith('2026-01-08')).toBe(true);
  });

  it('uses the latest attempt as the single topic result', () => {
    const attempts = [
      attempt('a', 'used-to-must', 40, 40, '2026-01-01T00:00:00.000Z'),
      attempt('b', 'used-to-must', 80, 66, '2026-01-02T00:00:00.000Z'),
    ];
    expect(getTopicMastery(attempts, 'used-to-must')).toBe(66);
    expect(getTopicMastery(attempts, 'other')).toBeNull();
  });
});
