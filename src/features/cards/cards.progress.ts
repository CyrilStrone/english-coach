import type { TopicProgress } from '@local/features/progress/progress';
import { isReviewDue } from '@local/features/scoring/scoring';
import type { TopicConfig } from '@local/features/topics/topics.schema';

import type { CardSession } from './cards.schema';

const RECALL_PRIOR_CORRECT = 2;
const RECALL_PRIOR_TOTAL = 4;
const RECALL_WINDOW = 60;

export const WEAK_RECALL_THRESHOLD = 65;

export interface TopicCardProgress {
  topicId: string;
  cards: number;
  correct: number;
  sessions: number;
  recall: number | null;
  lastAt: string | null;
}

export interface CardTotals {
  sessions: number;
  cards: number;
  correct: number;
  recall: number | null;
}

export interface ReviewTopic {
  topic: TopicConfig;
  mastery: number | null;
  recall: number | null;
  cards: number;
}

/**
 * Smoothed accuracy: 0 evidence starts at 50%, so one lucky card cannot show
 * 100% recall. The prior is worth four cards with two correct answers.
 */
export function calculateRecall(correct: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round(((correct + RECALL_PRIOR_CORRECT) / (total + RECALL_PRIOR_TOTAL)) * 100);
}

export function summarizeCardSessions(sessions: CardSession[]): CardTotals {
  let cards = 0;
  let correct = 0;

  for (const session of sessions) {
    for (const answer of session.answers) {
      cards += 1;
      if (answer.correct) correct += 1;
    }
  }

  return {
    sessions: sessions.length,
    cards,
    correct,
    recall: calculateRecall(correct, cards),
  };
}

export function buildCardProgress(topics: TopicConfig[], sessions: CardSession[]): TopicCardProgress[] {
  const byTopic = new Map<
    string,
    { cards: number; correct: number; recent: boolean[]; sessions: Set<string>; lastAt: string | null }
  >();

  for (const topic of topics) {
    byTopic.set(topic.id, { cards: 0, correct: 0, recent: [], sessions: new Set(), lastAt: null });
  }

  const ordered = [...sessions].sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());

  for (const session of ordered) {
    for (const answer of session.answers) {
      const entry = byTopic.get(answer.topicId);
      if (!entry) continue;

      entry.cards += 1;
      if (answer.correct) entry.correct += 1;
      entry.recent.push(answer.correct);
      if (entry.recent.length > RECALL_WINDOW) entry.recent.shift();
      entry.sessions.add(session.id);

      if (!entry.lastAt || new Date(session.completedAt).getTime() > new Date(entry.lastAt).getTime()) {
        entry.lastAt = session.completedAt;
      }
    }
  }

  return topics.map((topic) => {
    const entry = byTopic.get(topic.id) ?? {
      cards: 0,
      correct: 0,
      recent: [],
      sessions: new Set<string>(),
      lastAt: null,
    };
    const recentCorrect = entry.recent.filter(Boolean).length;

    return {
      topicId: topic.id,
      cards: entry.cards,
      correct: entry.correct,
      sessions: entry.sessions.size,
      recall: calculateRecall(recentCorrect, entry.recent.length),
      lastAt: entry.lastAt,
    };
  });
}

export function buildCardProgressMap(topics: TopicConfig[], sessions: CardSession[]) {
  return new Map(buildCardProgress(topics, sessions).map((item) => [item.topicId, item]));
}

export function getOverallRecall(cards: TopicCardProgress[]): number | null {
  const values = cards.map((item) => item.recall).filter((value): value is number => value !== null);
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function lastActivityAt(item: TopicProgress, card: TopicCardProgress | undefined) {
  const values = [item.latest?.completedAt, card?.lastAt].filter((value): value is string => Boolean(value));

  if (values.length === 0) return 0;
  return Math.max(...values.map((value) => new Date(value).getTime()));
}

function reviewGroup(item: TopicProgress, card: TopicCardProgress | undefined) {
  if (item.count > 0 && isReviewDue(item.nextReviewAt)) return 0;
  if ((item.mastery ?? 100) < WEAK_RECALL_THRESHOLD || (card?.recall ?? 100) < WEAK_RECALL_THRESHOLD) return 1;
  return 2;
}

/**
 * Picks studied topics for a mixed deck: overdue practice first, then weak
 * mastery or weak recall, then the least recently practised topics.
 */
export function pickReviewTopics(input: {
  progress: TopicProgress[];
  cards: TopicCardProgress[];
  limit?: number;
}): ReviewTopic[] {
  const cardsByTopic = new Map(input.cards.map((item) => [item.topicId, item]));

  return input.progress
    .filter((item) => item.count > 0 || (cardsByTopic.get(item.topic.id)?.cards ?? 0) > 0)
    .sort((a, b) => {
      const aCards = cardsByTopic.get(a.topic.id);
      const bCards = cardsByTopic.get(b.topic.id);

      const byGroup = reviewGroup(a, aCards) - reviewGroup(b, bCards);
      if (byGroup !== 0) return byGroup;

      const byRecall = (aCards?.recall ?? 100) - (bCards?.recall ?? 100);
      if (byRecall !== 0) return byRecall;

      const byMastery = (a.mastery ?? 100) - (b.mastery ?? 100);
      if (byMastery !== 0) return byMastery;

      return lastActivityAt(a, aCards) - lastActivityAt(b, bCards);
    })
    .slice(0, Math.max(0, Math.floor(input.limit ?? 3)))
    .map((item) => {
      const card = cardsByTopic.get(item.topic.id);

      return {
        topic: item.topic,
        mastery: item.mastery,
        recall: card?.recall ?? null,
        cards: card?.cards ?? 0,
      };
    });
}
