import { describe, expect, it } from 'vitest';

import { clozeBankOptions } from './cloze-mode';
import type { ClozeTask } from './types';

function task(optionSets: string[][]): ClozeTask {
  return {
    blanks: optionSets.map((options, index) => ({
      answer: options[0],
      id: `b${index + 1}`,
      options,
    })),
    id: 'cloze',
    text: optionSets.map((_, index) => `{{b${index + 1}}}`).join(' '),
    type: 'cloze',
  };
}

describe('clozeBankOptions', () => {
  it('returns a shared bank for identical option sets', () => {
    expect(
      clozeBankOptions(
        task([
          ['work', 'works'],
          ['work', 'works'],
        ]),
      ),
    ).toEqual(['work', 'works']);
  });

  it('returns a bank for a single blank', () => {
    expect(clozeBankOptions(task([['my', 'your']]))).toEqual(['my', 'your']);
  });

  it('returns null when blanks accept different options', () => {
    expect(
      clozeBankOptions(
        task([
          ['work', 'works'],
          ['go', 'goes'],
        ]),
      ),
    ).toBeNull();
  });

  it('compares option sets regardless of order', () => {
    expect(
      clozeBankOptions(
        task([
          ['work', 'works'],
          ['works', 'work'],
        ]),
      ),
    ).toEqual(['work', 'works']);
  });
});
