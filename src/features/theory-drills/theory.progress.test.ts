import type { TheorySection } from '@local/features/theory/theory.sections';

import { describe, expect, it } from 'vitest';

import { buildTheoryTopicSummary } from './theory.progress';
import type { TheorySession } from './theory-drill.schema';

function section(id: string, order: number): TheorySection {
  return { hash: `hash-${id}`, id, order, text: 'text', title: id };
}

function session(input: {
  id: string;
  sectionId: string;
  status: TheorySession['status'];
  score?: number;
}): TheorySession {
  const now = '2026-01-01T00:00:00.000Z';

  return {
    completedAt: now,
    correctCount: 0,
    durationSec: 0,
    feedbackLanguage: 'ru-RU',
    id: input.id,
    language: 'ru-RU',
    model: 'test',
    providerLabel: 'Test',
    results: [],
    score: input.score ?? 0,
    sectionId: input.sectionId,
    sectionTitle: input.sectionId,
    startedAt: now,
    status: input.status,
    taskCount: 1,
    tasks: [
      {
        answer: 'a',
        explanation: 'explanation',
        id: 't1',
        options: ['a', 'b'],
        sentence: 'A {{blank}} sentence.',
        type: 'cloze',
      },
    ],
    topicId: 'present-simple',
  };
}

describe('theory topic summary', () => {
  const sections = [section('one', 0), section('two', 1), section('three', 2)];

  it('hides the aggregate while the current section is not finished', () => {
    const created = session({ id: 's1', sectionId: 'one', status: 'created' });
    const summary = buildTheoryTopicSummary({ currentStatus: created.status, sections, sessions: [created] });

    expect(summary.showAggregate).toBe(false);
    expect(summary.completedSections).toBe(0);
    expect(summary.averageScore).toBeNull();
  });

  it('shows the aggregate and the next untouched section after a finished section', () => {
    const completed = session({ id: 's1', sectionId: 'one', score: 80, status: 'completed' });
    const summary = buildTheoryTopicSummary({ currentStatus: completed.status, sections, sessions: [completed] });

    expect(summary.showAggregate).toBe(true);
    expect(summary.completedSections).toBe(1);
    expect(summary.averageScore).toBe(80);
    expect(summary.nextSection?.id).toBe('two');
    expect(summary.allDone).toBe(false);
  });

  it('reports all sections as done', () => {
    const sessions = sections.map((item, index) =>
      session({ id: `s${index}`, sectionId: item.id, score: 70 + index, status: 'completed' }),
    );
    const summary = buildTheoryTopicSummary({
      currentStatus: 'completed',
      sections,
      sessions,
    });

    expect(summary.allDone).toBe(true);
    expect(summary.nextSection).toBeNull();
    expect(summary.averageScore).toBe(71);
  });

  it('skips sections that are already in progress', () => {
    const sessions = [
      session({ id: 's1', sectionId: 'one', score: 90, status: 'completed' }),
      session({ id: 's2', sectionId: 'two', status: 'incomplete' }),
    ];
    const summary = buildTheoryTopicSummary({ currentStatus: 'completed', sections, sessions });

    expect(summary.nextSection?.id).toBe('three');
  });

  it('hides the aggregate when another section is finished but the current one is not', () => {
    const sessions = [
      session({ id: 's1', sectionId: 'one', score: 90, status: 'completed' }),
      session({ id: 's2', sectionId: 'two', status: 'incomplete' }),
    ];
    const summary = buildTheoryTopicSummary({ currentStatus: 'incomplete', sections, sessions });

    expect(summary.showAggregate).toBe(false);
    expect(summary.completedSections).toBe(1);
  });
});
