import { describe, expect, it } from 'vitest';

import { taskScore } from './packs.grading';
import type { TestTask } from './packs.schema';

const single: TestTask = {
  answer: 'b',
  id: 't1',
  options: [
    { id: 'a', text: 'go' },
    { id: 'b', text: 'goes' },
  ],
  prompt: 'She ___ to work.',
  type: 'single-choice',
};

const multiple: TestTask = {
  answers: ['a', 'c'],
  id: 't2',
  options: [
    { id: 'a', text: 'I work' },
    { id: 'b', text: 'She work' },
    { id: 'c', text: 'They work' },
  ],
  prompt: 'Correct?',
  type: 'multiple-choice',
};

const cloze: TestTask = {
  blanks: [
    { answer: 'goes', id: 'b1', options: ['go', 'goes'] },
    { answer: 'studies', id: 'b2', options: ['study', 'studies'] },
  ],
  id: 't3',
  text: 'She {{b1}} and {{b2}}.',
  type: 'cloze',
};

const shortAnswer: TestTask = {
  accepted: ["He doesn't drive to work.", 'He does not drive to work.'],
  id: 't6',
  prompt: "Make the sentence negative: 'He drives to work.'",
  type: 'short-answer',
};

const completion: TestTask = {
  accepted: ["doesn't know", 'does not know'],
  id: 't8',
  prompt: 'Complete the sentence with the correct negative form: She ___ (not / know) the answer.',
  type: 'short-answer',
};

const codeLine: TestTask = {
  accepted: ['print(len(items))'],
  id: 't9',
  language: 'python',
  prompt: 'Выведи количество элементов в списке items.',
  snippet: 'items = [1, 2, 3]',
  type: 'code-line',
};

const codeBlock: TestTask = {
  accepted: ['def double(x):\n    return x * 2', 'def double(value):\n    return value * 2'],
  id: 't10',
  language: 'python',
  prompt: 'Напиши функцию double, которая удваивает число.',
  type: 'code-block',
};

const wordOrder: TestTask = {
  accepted: ['She usually gets up at seven.', 'Usually she gets up at seven.'],
  id: 't11',
  prompt: 'Put the words in the correct order.',
  type: 'word-order',
  words: ['usually', 'she', 'at seven', 'gets up'],
};

const spot: TestTask = {
  id: 't4',
  prompt: 'Find the error.',
  segments: [
    { error: false, id: 's1', text: 'She' },
    { error: true, id: 's2', text: 'go' },
    { error: false, id: 's3', text: 'to work' },
  ],
  type: 'spot-error',
};

describe('taskScore', () => {
  it('grades objective task types locally', () => {
    expect(taskScore(single, 'b')).toBe(100);
    expect(taskScore(single, 'a')).toBe(0);
    expect(taskScore(multiple, ['c', 'a'])).toBe(100);
    expect(taskScore(multiple, ['a'])).toBe(0);
    expect(taskScore(cloze, { b1: 'goes', b2: 'studies' })).toBe(100);
    expect(taskScore(cloze, { b1: 'go', b2: 'studies' })).toBe(0);
    expect(taskScore(spot, ['s2'])).toBe(100);
    expect(taskScore(spot, ['s1'])).toBe(0);
  });

  it('accepts smart punctuation and sentence endings in short answers', () => {
    expect(taskScore(shortAnswer, 'He doesn’t drive to work')).toBe(100);
    expect(taskScore(shortAnswer, "  he doesn't drive to work! ")).toBe(100);
    expect(taskScore(shortAnswer, 'He does not drive to work')).toBe(100);
    expect(taskScore(shortAnswer, 'He don’t drive to work')).toBe(0);
    expect(taskScore(shortAnswer, 'He drives to work')).toBe(0);
  });

  it('normalizes smart punctuation in cloze blanks', () => {
    const task: TestTask = {
      blanks: [{ answer: "doesn't", id: 'b1', options: ["doesn't", 'does not'] }],
      id: 't7',
      text: 'He {{b1}} drive to work.',
      type: 'cloze',
    };

    expect(taskScore(task, { b1: 'doesn’t' })).toBe(100);
    expect(taskScore(task, { b1: 'Doesn’t' })).toBe(100);
    expect(taskScore(task, { b1: 'does' })).toBe(0);
  });

  it('accepts the completed sentence when the task expects only the blank', () => {
    expect(taskScore(completion, 'She doesn’t know the answer')).toBe(100);
    expect(taskScore(completion, 'She does not know the answer.')).toBe(100);
    expect(taskScore(completion, "doesn't know")).toBe(100);
    expect(taskScore(completion, 'She know the answer')).toBe(0);
    expect(taskScore(completion, 'She knows the answer')).toBe(0);
  });

  it('rebuilds the completed sentence from a separate sentence field', () => {
    const split: TestTask = {
      accepted: ["doesn't know", 'does not know'],
      id: 't8b',
      prompt: 'Complete the sentence with the correct negative form.',
      sentence: 'She ___ (not / know) the answer.',
      type: 'short-answer',
    };

    expect(taskScore(split, 'She doesn’t know the answer')).toBe(100);
    expect(taskScore(split, 'She does not know the answer.')).toBe(100);
    expect(taskScore(split, "doesn't know")).toBe(100);
  });

  it('uses the AI evaluation for open responses', () => {
    const open: TestTask = {
      id: 't5',
      minWords: 10,
      prompt: 'Explain the rule.',
      rubric: 'Mentions -s for third person.',
      type: 'open-response',
    };

    expect(taskScore(open, 'answer', { score: 80 })).toBe(80);
    expect(taskScore(open, 'answer')).toBe(0);
  });

  it('grades code answers exactly but ignores line endings and trailing spaces', () => {
    expect(taskScore(codeLine, 'print(len(items))')).toBe(100);
    expect(taskScore(codeLine, '  print(len(items))')).toBe(0);
    expect(taskScore(codeLine, 'print(len(item))')).toBe(0);

    expect(taskScore(codeBlock, 'def double(x):\n    return x * 2')).toBe(100);
    expect(taskScore(codeBlock, '\ndef double(value):\r\n    return value * 2  \n\n')).toBe(100);
    expect(taskScore(codeBlock, 'def double(x):\n  return x * 2')).toBe(0);
    expect(taskScore(codeBlock, 'def double(x):\nreturn x * 2')).toBe(0);
    expect(taskScore(codeBlock, '')).toBe(0);
  });

  it('grades word order by the assembled sentence', () => {
    expect(taskScore(wordOrder, ['She', 'usually', 'gets', 'up', 'at', 'seven'])).toBe(100);
    expect(taskScore(wordOrder, ['Usually', 'she', 'gets', 'up', 'at', 'seven'])).toBe(100);
    expect(taskScore(wordOrder, ['She', 'gets', 'up', 'usually', 'at', 'seven'])).toBe(0);
    expect(taskScore(wordOrder, [])).toBe(0);
  });
});
