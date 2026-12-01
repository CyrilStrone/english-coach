import { describe, expect, it } from 'vitest';

import { clozeBankOptions, placeClozeWord } from './cloze-mode';
import type { ClozeTask } from './types';

function task(optionSets: string[][], answers?: string[]): ClozeTask {
  return {
    blanks: optionSets.map((options, index) => ({
      answer: answers?.[index] ?? options[0],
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
        task(
          [
            ['work', 'works'],
            ['work', 'works'],
          ],
          ['work', 'works'],
        ),
      ),
    ).toEqual([
      { id: '0:work', word: 'work' },
      { id: '0:works', word: 'works' },
    ]);
  });

  it('returns a bank for a single blank', () => {
    expect(clozeBankOptions(task([['my', 'your']]))).toEqual([
      { id: '0:my', word: 'my' },
      { id: '0:your', word: 'your' },
    ]);
  });

  it('returns one chip per use when a word answers several blanks', () => {
    expect(
      clozeBankOptions(
        task(
          [
            ['It', 'She'],
            ['It', 'She'],
          ],
          ['It', 'It'],
        ),
      ),
    ).toEqual([
      { id: '0:It', word: 'It' },
      { id: '1:It', word: 'It' },
      { id: '0:She', word: 'She' },
    ]);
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
        task(
          [
            ['work', 'works'],
            ['works', 'work'],
          ],
          ['work', 'works'],
        ),
      ),
    ).toEqual([
      { id: '0:work', word: 'work' },
      { id: '0:works', word: 'works' },
    ]);
  });
});

describe('placeClozeWord', () => {
  it('keeps the same word in other blanks when pickers are independent', () => {
    const values = { b1: 'works', b2: 'starts' };

    expect(placeClozeWord(values, 'b3', 'works', null)).toEqual({
      b1: 'works',
      b2: 'starts',
      b3: 'works',
    });
    expect(values).toEqual({ b1: 'works', b2: 'starts' });
  });

  it('moves a shared-bank word out of the blank that used it', () => {
    expect(placeClozeWord({ b1: 'works', b2: 'starts' }, 'b3', 'works', 1)).toEqual({
      b2: 'starts',
      b3: 'works',
    });
  });

  it('keeps a word in other blanks while a bank copy is still free', () => {
    expect(placeClozeWord({ b1: 'It' }, 'b2', 'It', 2)).toEqual({
      b1: 'It',
      b2: 'It',
    });
  });

  it('moves the word once every bank copy is taken', () => {
    expect(placeClozeWord({ b1: 'It', b2: 'It' }, 'b3', 'It', 2)).toEqual({
      b2: 'It',
      b3: 'It',
    });
  });

  it('replaces the previous value in the same blank', () => {
    expect(placeClozeWord({ b1: 'work' }, 'b1', 'works', null)).toEqual({ b1: 'works' });
  });
});
