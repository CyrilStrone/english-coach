import { describe, expect, it } from 'vitest';

import { ManifestSchema, PackConfigSchema, TestSetSchema } from './packs.schema';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const contentDir = join(process.cwd(), 'public', 'content');

function readJson(path: string) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

describe('pack content', () => {
  it('has a valid manifest and pack config', () => {
    const manifest = ManifestSchema.parse(readJson(join(contentDir, 'manifest.json')));
    expect(manifest.packs.length).toBeGreaterThan(0);

    for (const entry of manifest.packs) {
      const pack = PackConfigSchema.parse(readJson(join(contentDir, entry.packUrl)));
      expect(pack.id).toBe(entry.id);

      for (const item of pack.catalog) {
        if (item.theory) {
          expect(existsSync(join(contentDir, entry.packUrl, '..', item.theory)), `${item.id}: ${item.theory}`).toBe(
            true,
          );
        }

        for (const ref of item.testSets) {
          const testSet = TestSetSchema.parse(readJson(join(contentDir, entry.packUrl, '..', ref.path)));
          expect(testSet.mode, `${testSet.id}: mode`).toBe(ref.mode);
          for (const task of testSet.tasks) {
            if (task.type === 'single-choice') {
              expect(
                task.options.some((option) => option.id === task.answer),
                `${task.id}: answer`,
              ).toBe(true);
            }
          }
        }
      }
    }
  });
});
