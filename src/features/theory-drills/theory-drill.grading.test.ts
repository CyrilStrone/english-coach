import { describe, expect, it } from 'vitest';

import { gradeTheoryCloze, gradeTheoryRule, gradeTheoryTransform, normalizeTheoryAnswer } from './theory-drill.grading';
import type { TheoryClozeTask, TheoryRuleTask, TheoryTransformTask } from './theory-drill.schema';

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

const rule: TheoryRuleTask = {
  blanks: [
    { answer: 'has', explanation: 'third person', id: 'b1' },
    { answer: 'have', explanation: 'other subjects', id: 'b2' },
  ],
  explanation: 'Use has for third person singular.',
  id: 'rule',
  instruction: 'Complete the rule.',
  options: ['has', 'have', 'had', 'will'],
  sentences: [
    { id: 's1', text: 'he / she / it + {{b1}}' },
    { id: 's2', text: 'I / you / we / they + {{b2}}' },
  ],
  type: 'rule',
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

  it('grades rule blanks with partial credit', () => {
    const partial = gradeTheoryRule(rule, { b1: 'has', b2: 'had' });
    expect(partial.correct).toBe(false);
    expect(partial.score).toBe(50);
    expect(partial.blanks).toHaveLength(2);
    expect(partial.blanks[0].correct).toBe(true);
    expect(partial.blanks[1].correct).toBe(false);

    const full = gradeTheoryRule(rule, { b1: 'has', b2: 'Have' });
    expect(full.correct).toBe(true);
    expect(full.score).toBe(100);
  });
});
