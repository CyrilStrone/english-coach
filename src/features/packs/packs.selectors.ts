import type { InstalledPack, InstalledTestSet, PackAttempt, PackGroup } from '@local/features/packs/packs.schema';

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

/** Group ids stay stable; the title is only for the interface. */
export function groupTitle(group: PackGroup) {
  return group.title ?? group.id;
}

/** Reads the single theory document, including packs installed before v2. */
export function packTheory(pack: InstalledPack, entryId: string) {
  return (
    pack.theory[entryId] ??
    pack.theory[`${entryId}:${pack.theoryLanguage}`] ??
    pack.theory[`${entryId}:ru-RU`] ??
    pack.theory[`${entryId}:en-US`] ??
    Object.entries(pack.theory).find(([key]) => key.startsWith(`${entryId}:`))?.[1] ??
    ''
  );
}

/** Pack default unless the learner overrides the task language for this subject. */
export function resolveTaskLanguage(pack: InstalledPack, overrides: Record<string, string> | undefined) {
  return overrides?.[pack.id] ?? pack.language;
}
