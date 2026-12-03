import { describe, expect, it } from 'vitest';

import { validateGeneratedSet } from './pack-ai';
import type { TestTask } from './packs.schema';

function choice(id: string, prompt = 'Choose the correct pronoun.', sentence = 'This is ___.'): TestTask {
  return {
    answer: 'a',
    id,
    options: [
      { id: 'a', text: 'mine' },
      { id: 'b', text: 'my' },
    ],
    prompt,
    sentence,
    type: 'single-choice',
  };
}

function cloze(id: string, text = 'I {{b1}} here.'): TestTask {
  return {
    blanks: [{ answer: 'work', id: 'b1', options: ['work', 'works'] }],
    id,
    text,
    type: 'cloze',
  };
}

function spot(id: string, text = 'She go [to work].'): TestTask {
  return {
    id,
    prompt: 'Find the mistake.',
    segments: [{ error: true, id: 's1', text }],
    type: 'spot-error',
  };
}

describe('validateGeneratedSet', () => {
  it('requires at least three task types when three are allowed', () => {
    expect(() =>
      validateGeneratedSet(
        [
          choice('1', 'Choose the correct pronoun.', 'One ___.'),
          choice('2', 'Choose the correct pronoun.', 'Two ___.'),
          choice('3', 'Choose the correct pronoun.', 'Three ___.'),
        ],
        ['single-choice', 'cloze', 'spot-error'],
      ),
    ).toThrow(/three different task types/);

    expect(() =>
      validateGeneratedSet(
        [choice('1', 'Choose the correct pronoun.', 'This is ___.'), cloze('2'), spot('3')],
        ['single-choice', 'cloze', 'spot-error'],
      ),
    ).not.toThrow();
  });

  it('allows only two tasks of the same type', () => {
    const tasks = [
      choice('1', 'Choose the correct pronoun.', 'One ___.'),
      choice('2', 'Choose the correct pronoun.', 'Two ___.'),
      choice('3', 'Choose the correct pronoun.', 'Three ___.'),
      cloze('4'),
      spot('5'),
    ];

    expect(() => validateGeneratedSet(tasks, ['single-choice', 'cloze', 'spot-error'])).toThrow(/no more than two/i);
  });

  it('rejects duplicate stems', () => {
    const tasks = [choice('1'), choice('2')];

    expect(() => validateGeneratedSet(tasks, ['single-choice'])).toThrow(/repeat the same stem/);
  });

  it('rejects a generic choice prompt without context', () => {
    const task = choice('1', 'Choose the correct word.', '');

    expect(() => validateGeneratedSet([task], ['single-choice'])).toThrow(/add a sentence with context/);
  });

  it('accepts a generic prompt when the sentence provides context', () => {
    expect(() => validateGeneratedSet([choice('1')], ['single-choice'])).not.toThrow();
  });
});
