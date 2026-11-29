import { describe, expect, it } from 'vitest';

import { TOPICS } from './topics.registry';

describe('topic titles', () => {
  it('uses the same English title in both locales', () => {
    for (const topic of TOPICS) {
      expect(topic.title['ru-RU'], topic.id).toBe(topic.title['en-US']);
      expect(topic.title['ru-RU'], topic.id).not.toMatch(/[А-Яа-яЁё]/);
    }
  });
});
