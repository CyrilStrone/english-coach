import {
  getMasteryBand,
  getMasteryConfidence,
  isReviewDue,
  type MasteryBand,
  type MasteryConfidence,
} from '@local/features/scoring/scoring';
import type { Attempt } from '@local/features/tests/test.schema';
import type { TopicConfig } from '@local/features/topics/topics.schema';

export interface TopicProgress {
  topic: TopicConfig;
  attempts: Attempt[];
  mastery: number | null;
  latest: Attempt | null;
  best: number | null;
  count: number;
  nextReviewAt: string | null;
  lastScore: number | null;
  status: MasteryBand | 'due';
  confidence: MasteryConfidence;
}

export function buildTopicProgress(topics: TopicConfig[], attempts: Attempt[]): TopicProgress[] {
  const attemptsByTopic = new Map<string, Attempt[]>();
  for (const attempt of attempts) {
    const list = attemptsByTopic.get(attempt.topicId);
    if (list) list.push(attempt);
    else attemptsByTopic.set(attempt.topicId, [attempt]);
  }

  return topics.map((topic) => {
    const topicAttempts = [...(attemptsByTopic.get(topic.id) ?? [])].sort(
      (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime(),
    );
    const latest = topicAttempts.at(-1) ?? null;
    const mastery = latest?.masteryAfter ?? null;
    const due = isReviewDue(latest?.nextReviewAt);

    return {
      topic,
      attempts: topicAttempts,
      mastery,
      latest,
      best: topicAttempts.length > 0 ? Math.max(...topicAttempts.map((attempt) => attempt.totalScore)) : null,
      count: topicAttempts.length,
      nextReviewAt: latest?.nextReviewAt ?? null,
      lastScore: latest?.totalScore ?? null,
      status: due ? 'due' : getMasteryBand(mastery),
      confidence: getMasteryConfidence(topicAttempts.length),
    };
  });
}

export type TopicSuggestionReason = 'due' | 'weak' | 'new' | 'review';

export interface SuggestedTopic extends TopicProgress {
  reason: TopicSuggestionReason;
}

const SUGGESTION_REASON_ORDER: Record<TopicSuggestionReason, number> = {
  due: 0,
  weak: 1,
  new: 2,
  review: 3,
};

const LEVEL_ORDER: Record<TopicConfig['level'], number> = {
  A1: 0,
  A2: 1,
  B1: 2,
  B2: 3,
};

export const WEAK_MASTERY_THRESHOLD = 65;

function getSuggestionReason(item: TopicProgress): TopicSuggestionReason {
  if (item.count > 0 && isReviewDue(item.nextReviewAt)) return 'due';
  if (item.count > 0 && (item.mastery ?? 0) < WEAK_MASTERY_THRESHOLD) return 'weak';
  if (item.count === 0) return 'new';
  return 'review';
}

function reviewTime(item: TopicProgress) {
  return item.nextReviewAt ? new Date(item.nextReviewAt).getTime() : Number.POSITIVE_INFINITY;
}

/**
 * Picks the topics that deserve attention next: overdue reviews, then weak
 * topics, then the next unstudied topic by level, then the nearest review.
 */
export function getSuggestedTopics(progress: TopicProgress[], limit = 2): SuggestedTopic[] {
  const safeLimit = Math.max(0, Math.floor(limit));

  return progress
    .map((item) => ({ ...item, reason: getSuggestionReason(item) }))
    .sort((a, b) => {
      const byReason = SUGGESTION_REASON_ORDER[a.reason] - SUGGESTION_REASON_ORDER[b.reason];
      if (byReason !== 0) return byReason;

      if (a.reason === 'due' || a.reason === 'review') {
        const byReview = reviewTime(a) - reviewTime(b);
        if (byReview !== 0) return byReview;
      }

      if (a.reason === 'weak') {
        const byMastery = (a.mastery ?? 0) - (b.mastery ?? 0);
        if (byMastery !== 0) return byMastery;
      }

      if (a.reason === 'new') {
        const byLevel = LEVEL_ORDER[a.topic.level] - LEVEL_ORDER[b.topic.level];
        if (byLevel !== 0) return byLevel;
      }

      return a.topic.title['en-US'].localeCompare(b.topic.title['en-US']);
    })
    .slice(0, safeLimit);
}

export function buildTopicProgressMap(topics: TopicConfig[], attempts: Attempt[]) {
  return new Map(buildTopicProgress(topics, attempts).map((progress) => [progress.topic.id, progress]));
}
