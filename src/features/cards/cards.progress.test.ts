import type { TopicProgress } from '@local/features/progress/progress';
import type { TopicConfig, TopicLevel } from '@local/features/topics/topics.schema';

import { describe, expect, it } from 'vitest';

import { buildCardProgress, calculateRecall, pickReviewTopics, summarizeCardSessions } from './cards.progress';
import type { CardSession } from './cards.schema';

function makeTopic(id: string, level: TopicLevel = 'A1'): TopicConfig {
  return { id, level } as TopicConfig;
}

function makeSession(id: string, completedAt: string, answers: { topicId: string; correct: boolean }[]): CardSession {
  const correctCount = answers.filter((answer) => answer.correct).length;

  return {
    id,
    status: 'completed',
    mode: 'topic',
    level: 'A1',
    topicIds: [...new Set(answers.map((answer) => answer.topicId))],
    startedAt: completedAt,
    completedAt,
    durationSec: 60,
    cardCount: answers.length,
    correctCount,
    score: Math.round((correctCount / answers.length) * 100),
    providerLabel: 'test',
    model: 'test',
    answers: answers.map((answer, index) => ({
      cardId: `${id}-${index}`,
      topicId: answer.topicId,
      ruleId: 'rule',
      type: 'fill',
      correct: answer.correct,
      given: 'x',
      expected: 'y',
      sentence: 'Sentence.',
      explanation: 'Explanation.',
    })),
  };
}

function makeProgress(input: {
  id: string;
  level?: TopicLevel;
  count?: number;
  mastery?: number | null;
  nextReviewAt?: string | null;
  completedAt?: string | null;
}): TopicProgress {
  const count = input.count ?? 0;

  return {
    topic: makeTopic(input.id, input.level),
    attempts: [],
    mastery: input.mastery ?? null,
    latest: input.completedAt
      ? ({
          completedAt: input.completedAt,
        } as TopicProgress['latest'])
      : null,
    best: null,
    count,
    nextReviewAt: input.nextReviewAt ?? null,
    lastScore: null,
    status: 'new',
    confidence: 'none',
  };
}

describe('card progress', () => {
  it('smooths recall so one lucky card is not 100%', () => {
    expect(calculateRecall(0, 0)).toBeNull();
    expect(calculateRecall(1, 1)).toBe(60);
    expect(calculateRecall(10, 10)).toBe(86);
    expect(calculateRecall(0, 4)).toBe(25);
  });

  it('aggregates card accuracy per topic', () => {
    const sessions = [
      makeSession('s1', '2026-01-01T00:00:00.000Z', [
        { topicId: 'a1', correct: true },
        { topicId: 'a1', correct: true },
        { topicId: 'b1', correct: false },
      ]),
      makeSession('s2', '2026-01-02T00:00:00.000Z', [{ topicId: 'a1', correct: false }]),
    ];

    const progress = buildCardProgress([makeTopic('a1'), makeTopic('b1'), makeTopic('b2', 'B2')], sessions);
    const a1 = progress.find((item) => item.topicId === 'a1');
    const b1 = progress.find((item) => item.topicId === 'b1');
    const b2 = progress.find((item) => item.topicId === 'b2');

    expect(a1).toMatchObject({ cards: 3, correct: 2, sessions: 2, recall: 57 });
    expect(b1).toMatchObject({ cards: 1, correct: 0, sessions: 1, recall: 40 });
    expect(b2).toMatchObject({ cards: 0, correct: 0, sessions: 0, recall: null });
    expect(summarizeCardSessions(sessions)).toEqual({ sessions: 2, cards: 4, correct: 2, recall: 50 });
  });

  it('prioritises overdue and weak topics for review', () => {
    const progress = [
      makeProgress({ id: 'due', count: 1, mastery: 90, nextReviewAt: '2020-01-01T00:00:00.000Z' }),
      makeProgress({ id: 'weak', count: 1, mastery: 30, nextReviewAt: '2030-01-01T00:00:00.000Z' }),
      makeProgress({ id: 'new' }),
      makeProgress({ id: 'fresh', count: 1, mastery: 95, nextReviewAt: '2030-01-01T00:00:00.000Z' }),
    ];
    const cards = [
      { topicId: 'due', cards: 0, correct: 0, sessions: 0, recall: null, lastAt: null },
      { topicId: 'weak', cards: 0, correct: 0, sessions: 0, recall: null, lastAt: null },
      { topicId: 'new', cards: 0, correct: 0, sessions: 0, recall: null, lastAt: null },
      { topicId: 'fresh', cards: 0, correct: 0, sessions: 0, recall: null, lastAt: null },
    ];

    const picked = pickReviewTopics({ progress, cards, limit: 3 }).map((item) => item.topic.id);

    expect(picked).toEqual(['due', 'weak', 'fresh']);
  });

  it('includes card-only topics and orders them by weak recall', () => {
    const progress = [makeProgress({ id: 'cards-weak' }), makeProgress({ id: 'cards-good' })];
    const cards = [
      { topicId: 'cards-weak', cards: 5, correct: 1, sessions: 1, recall: 33, lastAt: '2026-01-01T00:00:00.000Z' },
      { topicId: 'cards-good', cards: 5, correct: 5, sessions: 1, recall: 78, lastAt: '2025-01-01T00:00:00.000Z' },
    ];

    expect(pickReviewTopics({ progress, cards, limit: 2 }).map((item) => item.topic.id)).toEqual([
      'cards-weak',
      'cards-good',
    ]);
  });
});
