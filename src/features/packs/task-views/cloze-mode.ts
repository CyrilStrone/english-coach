import type { ClozeTask } from './types';

export type ClozeValues = Record<string, string>;

export type ClozeBankWord = {
  /** Unique id for drag-and-drop and list keys; the same word can have several chips. */
  id: string;
  word: string;
};

/**
 * A shared word bank only works when every blank accepts the same options.
 * Otherwise each blank gets its own picker.
 *
 * A shared bank holds one chip per word use, so a word that answers several
 * blanks gets several chips instead of a single one that cannot fill them all.
 */
export function clozeBankOptions(task: ClozeTask): ClozeBankWord[] | null {
  if (task.blanks.length === 0) return null;

  const first = task.blanks[0].options;
  const sameOptions = task.blanks.every(
    (blank) => blank.options.length === first.length && blank.options.every((option) => first.includes(option)),
  );

  if (!sameOptions) return null;

  const answerCounts = new Map<string, number>();
  for (const blank of task.blanks) {
    answerCounts.set(blank.answer, (answerCounts.get(blank.answer) ?? 0) + 1);
  }

  return first.flatMap((word) => {
    const copies = Math.max(answerCounts.get(word) ?? 0, 1);
    return Array.from({ length: copies }, (_, copy) => ({ id: `${copy}:${word}`, word }));
  });
}

/**
 * A word from a shared bank uses one chip, so placing it frees a copy only
 * when every copy is already taken. Independent pickers offer their own
 * options per blank and must keep the same word in other blanks.
 */
export function placeClozeWord(
  values: ClozeValues,
  blankId: string,
  word: string,
  bankCopies: number | null,
): ClozeValues {
  const next = { ...values };

  if (bankCopies !== null) {
    const otherBlanks = Object.keys(next).filter((id) => id !== blankId && next[id] === word);

    while (otherBlanks.length >= bankCopies) {
      const freed = otherBlanks.shift();
      if (freed === undefined) break;
      delete next[freed];
    }
  }

  next[blankId] = word;
  return next;
}
