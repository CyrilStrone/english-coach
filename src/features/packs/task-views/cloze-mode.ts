import type { ClozeTask } from './types';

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
