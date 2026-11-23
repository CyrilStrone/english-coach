import type { TopicConfig, TopicLevel } from '@local/features/topics/topics.schema';

import { describe, expect, it } from 'vitest';

import { getSuggestedTopics, type TopicProgress } from './progress';

function makeProgress(input: {
  id: string;
  level: TopicLevel;
  count?: number;
  mastery?: number | null;
  nextReviewAt?: string | null;
}): TopicProgress {
  const count = input.count ?? 0;

  return {
    topic: { id: input.id, level: input.level } as TopicConfig,
    attempts: [],
    mastery: input.mastery ?? null,
    latest: null,
    best: null,
    count,
    nextReviewAt: input.nextReviewAt ?? null,
    lastScore: null,
    status: 'new',
    confidence: 'none',
  };
}

describe('getSuggestedTopics', () => {
  it('puts overdue reviews first, earliest first', () => {
    const topics = [
      makeProgress({ id: 'future', level: 'A1', count: 1, mastery: 90, nextReviewAt: '2030-01-01T00:00:00.000Z' }),
      makeProgress({ id: 'due-late', level: 'B1', count: 1, mastery: 80, nextReviewAt: '2020-01-02T00:00:00.000Z' }),
      makeProgress({ id: 'due-early', level: 'B2', count: 1, mastery: 80, nextReviewAt: '2020-01-01T00:00:00.000Z' }),
    ];

    expect(getSuggestedTopics(topics, 2).map((item) => item.topic.id)).toEqual(['due-early', 'due-late']);
  });

  it('prefers weak topics over new and scheduled reviews', () => {
    const topics = [
      makeProgress({ id: 'new', level: 'A1' }),
      makeProgress({ id: 'weak-low', level: 'B1', count: 1, mastery: 30, nextReviewAt: '2030-01-01T00:00:00.000Z' }),
      makeProgress({ id: 'weak-high', level: 'B2', count: 1, mastery: 55, nextReviewAt: '2030-01-01T00:00:00.000Z' }),
      makeProgress({ id: 'review', level: 'A2', count: 1, mastery: 85, nextReviewAt: '2030-01-01T00:00:00.000Z' }),
    ];

    expect(getSuggestedTopics(topics, 2).map((item) => item.topic.id)).toEqual(['weak-low', 'weak-high']);
  });

  it('orders new topics by level and falls back to the nearest review', () => {
    const topics = [
      makeProgress({ id: 'review-late', level: 'A1', count: 1, mastery: 90, nextReviewAt: '2030-02-01T00:00:00.000Z' }),
      makeProgress({ id: 'b1', level: 'B1' }),
      makeProgress({ id: 'a1', level: 'A1' }),
      makeProgress({ id: 'review-soon', level: 'A1', count: 1, mastery: 90, nextReviewAt: '2030-01-01T00:00:00.000Z' }),
    ];

    expect(getSuggestedTopics(topics, 4).map((item) => item.topic.id)).toEqual([
      'a1',
      'b1',
      'review-soon',
      'review-late',
    ]);
  });

  it('treats empty and negative limits as no suggestions', () => {
    const topics = [makeProgress({ id: 'a1', level: 'A1' })];

    expect(getSuggestedTopics(topics, 0)).toEqual([]);
    expect(getSuggestedTopics(topics, -1)).toEqual([]);
  });
});
