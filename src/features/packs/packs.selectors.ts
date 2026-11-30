import type { InstalledTestSet, PackAttempt } from '@local/features/packs/packs.schema';

/**
 * Attempts that still belong to a test set of the installed pack.
 * Rows written by older app versions have no matching test set and must not
 * appear in the current subject's progress.
 */
export function selectCurrentAttempts(
  attempts: PackAttempt[],
  testSets: InstalledTestSet[],
  packId: string | undefined,
  entryId?: string,
) {
  if (!packId) return [];

  const keys = new Set(testSets.filter((set) => set.packId === packId).map((set) => set.key));

  return attempts.filter(
    (attempt) => attempt.packId === packId && keys.has(attempt.testSetKey) && (!entryId || attempt.entryId === entryId),
  );
}
