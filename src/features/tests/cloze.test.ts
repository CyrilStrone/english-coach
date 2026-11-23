import { describe, expect, it } from 'vitest';

import { gradeCloze, parseSentence } from './cloze';
import type { GeneratedTest } from './test.schema';

const test: GeneratedTest = {
  id: 'test',
  topicId: 'used-to-must',
  topicVersion: 1,
  level: 'B1',
  title: 'Test',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  startedAt: null,
  status: 'ready',
  providerLabel: 'test',
  model: 'test',
  promptVersion: 'test',
  writingTasks: [],
  clozeExercises: [
    {
      id: 'c1',
      sentences: [
        { id: 'c1-s1', text: 'I {{c1-b1}} play outside and you {{c1-b2}} rest.' },
        { id: 'c1-s2', text: 'Nothing to fill here.' },
      ],
      blanks: [
        { id: 'c1-b1', answer: 'used to', explanation: 'Past habit.' },
        { id: 'c1-b2', answer: 'must', explanation: 'Obligation.' },
      ],
      options: ['used to', 'must', 'use to', 'musted'],
    },
  ],
  draft: null,
  attemptId: null,
};

describe('cloze helpers', () => {
  it('parses text and blank segments', () => {
    expect(parseSentence('I {{c1-b1}} play and you {{c1-b2}} rest.')).toEqual([
      { type: 'text', value: 'I ' },
      { type: 'blank', id: 'c1-b1' },
      { type: 'text', value: ' play and you ' },
      { type: 'blank', id: 'c1-b2' },
      { type: 'text', value: ' rest.' },
    ]);
  });

  it('grades answers locally and normalizes whitespace', () => {
    const result = gradeCloze(test, { 'c1-b1': ' used   TO ', 'c1-b2': 'musted' });
    expect(result.correct).toBe(1);
    expect(result.total).toBe(2);
    expect(result.score).toBe(50);
    expect(result.items[0].correct).toBe(true);
    expect(result.items[1].correct).toBe(false);
  });

  it('handles missing answers', () => {
    const result = gradeCloze(test, {});
    expect(result.score).toBe(0);
    expect(result.items.every((item) => !item.correct)).toBe(true);
  });
});
