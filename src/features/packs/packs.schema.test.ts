import { describe, expect, it } from 'vitest';

import { InstalledPackSchema, PackConfigSchema } from './packs.schema';
import { packTheory, resolveTaskLanguage } from './packs.selectors';

const v1Entry = {
  id: 'entry',
  group: 'basics',
  title: { 'ru-RU': 'Раздел', 'en-US': 'Entry' },
  description: { 'ru-RU': 'Описание', 'en-US': 'Description' },
  theory: { 'ru-RU': 'theory/entry.ru-RU.md', 'en-US': 'theory/entry.en-US.md' },
};

const v1Pack = {
  schemaVersion: 1,
  id: 'pack',
  version: '1.0.0',
  title: { 'ru-RU': 'Пакет', 'en-US': 'Pack' },
  description: { 'ru-RU': 'Описание пака', 'en-US': 'Pack description' },
  language: 'en',
  groups: [{ id: 'basics', title: { 'ru-RU': 'Основы', 'en-US': 'Basics' }, order: 10 }],
  levels: ['A1'],
  catalog: [v1Entry],
};

function installedV1(now = '2026-01-01T00:00:00.000Z') {
  return InstalledPackSchema.parse({
    config: {
      ...v1Pack,
      id: 'pack',
      version: '1.0.0',
    },
    description: v1Pack.description,
    id: 'pack',
    installedAt: now,
    language: 'en',
    sourceUrl: 'http://localhost/pack.json',
    tags: [],
    theory: {
      'entry:en-US': 'English theory',
      'entry:ru-RU': 'Русская теория',
    },
    title: v1Pack.title,
    updatedAt: now,
    version: '1.0.0',
  });
}

describe('pack schema v2', () => {
  it('normalizes v1 packs to a single theory language', () => {
    const config = PackConfigSchema.parse(v1Pack);

    expect(config.schemaVersion).toBe(2);
    expect(config.theoryLanguage).toBe('ru');
    expect(config.title).toBe('Пакет');
    expect(config.groups[0].title).toBe('Основы');
    expect(config.catalog[0].theory).toBe('theory/entry.ru-RU.md');
  });

  it('normalizes installed v1 packs and reads the single theory', () => {
    const pack = installedV1();

    expect(pack.title).toBe('Пакет');
    expect(pack.theoryLanguage).toBe('ru');
    expect(packTheory(pack, 'entry')).toBe('Русская теория');
  });

  it('uses the pack task language until the learner overrides it', () => {
    const pack = installedV1();

    expect(resolveTaskLanguage(pack, {})).toBe('en');
    expect(resolveTaskLanguage(pack, { pack: 'ru' })).toBe('ru');
  });
});
