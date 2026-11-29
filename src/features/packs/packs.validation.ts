import type { PackSection } from './packs.schema';

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Returns an error when too many cloze options come from one interchangeable group. */
export function sectionClozeOptionError(section: PackSection, options: string[]) {
  const normalized = options.map(normalize);

  for (const group of section.validation.cloze.optionGroups) {
    const allowed = new Set(group.options.map(normalize));
    const count = normalized.filter((option) => allowed.has(option)).length;

    if (count > group.maxSelected) {
      return `Cloze has ${count} options from "${group.id}", but at most ${group.maxSelected} is allowed.`;
    }
  }

  return null;
}
