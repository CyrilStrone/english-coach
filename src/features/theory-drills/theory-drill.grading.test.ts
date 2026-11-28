import { describe, expect, it } from 'vitest';

import { gradeTheoryCloze, gradeTheoryTransform, normalizeTheoryAnswer } from './theory-drill.grading';
import type { TheoryClozeTask, TheoryTransformTask } from './theory-drill.schema';

const cloze: TheoryClozeTask = {
  answer: 'has lost',
  explanation: 'has + V3',
  id: 'cloze',
  options: ['has lost', 'have lost', 'lost', 'loses'],
  sentence: 'She {{blank}} her key.',
  type: 'cloze',
};

const transform: TheoryTransformTask = {
  answers: ['I have finished my work.', "I've finished my work."],
  explanation: 'have + V3',
  id: 'transform',
  instruction: 'Rewrite in the present perfect.',
  source: 'I finished my work.',
  type: 'transform',
};

describe('theory drill grading', () => {
  it('normalizes case, punctuation, and whitespace', () => {
    expect(normalizeTheoryAnswer("  I've   FINISHED my work! ")).toBe("i've finished my work");
  });

  it('grades cloze answers', () => {
    expect(gradeTheoryCloze(cloze, 'Has Lost').correct).toBe(true);
    expect(gradeTheoryCloze(cloze, 'lost').correct).toBe(false);
  });

  it('accepts every transform variant', () => {
    expect(gradeTheoryTransform(transform, 'i have finished my work').correct).toBe(true);
    expect(gradeTheoryTransform(transform, "I've finished my work").correct).toBe(true);
    expect(gradeTheoryTransform(transform, 'I finished my work').correct).toBe(false);
  });
});
