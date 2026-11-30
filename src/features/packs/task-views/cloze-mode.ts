import type { ClozeTask } from './types';

export type ClozeValues = Record<string, string>;

/**
 * A shared word bank only works when every blank accepts the same options.
 * Otherwise each blank gets its own picker.
 */
export function clozeBankOptions(task: ClozeTask): string[] | null {
  if (task.blanks.length === 0) return null;

  const first = task.blanks[0].options;
  const sameOptions = task.blanks.every(
    (blank) => blank.options.length === first.length && blank.options.every((option) => first.includes(option)),
  );

  return sameOptions ? [...first] : null;
}

/**
 * A word from a shared bank can be used once, so placing it moves it out of
 * any other blank. Independent pickers offer their own options per blank and
 * must keep the same word in other blanks.
 */
export function placeClozeWord(values: ClozeValues, blankId: string, word: string, sharedBank: boolean): ClozeValues {
  const next = { ...values };

  if (sharedBank) {
    for (const [id, value] of Object.entries(next)) {
      if (value === word) delete next[id];
    }
  }

  next[blankId] = word;
  return next;
}
