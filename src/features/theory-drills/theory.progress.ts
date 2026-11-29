import type { TheorySection } from '@local/features/theory/theory.sections';

import type { TheorySession } from './theory-drill.schema';

export interface TheoryTopicSummary {
  completedSections: number;
  averageScore: number | null;
  nextSection: TheorySection | null;
  allDone: boolean;
  /** The topic summary only makes sense after the current section is finished. */
  showAggregate: boolean;
}

/**
 * Aggregates the topic across sessions. Untouched and partially finished
 * sections never count as a next step; the summary is hidden until the
 * current section is completed.
 */
export function buildTheoryTopicSummary(input: {
  sections: TheorySection[];
  sessions: TheorySession[];
  currentStatus: TheorySession['status'];
}): TheoryTopicSummary {
  const completedIds = new Set(
    input.sessions.filter((session) => session.status === 'completed').map((session) => session.sectionId),
  );
  const inProgressIds = new Set(
    input.sessions.filter((session) => session.status !== 'completed').map((session) => session.sectionId),
  );

  const completedSections = input.sections.filter((section) => completedIds.has(section.id)).length;
  const scores = input.sessions.filter((session) => session.status === 'completed').map((session) => session.score);
  const averageScore =
    scores.length > 0 ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : null;
  const nextSection =
    input.sections.find((section) => !completedIds.has(section.id) && !inProgressIds.has(section.id)) ?? null;

  return {
    allDone: input.sections.length > 0 && completedSections === input.sections.length,
    averageScore,
    completedSections,
    nextSection,
    showAggregate: input.currentStatus === 'completed' && completedSections > 0,
  };
}
