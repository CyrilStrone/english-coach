import { logger } from '@local/core/logger';

import { type TopicConfig, TopicConfigSchema } from './topics.schema';

const modules = import.meta.glob('./catalog/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

const parsed: TopicConfig[] = [];

for (const [path, raw] of Object.entries(modules)) {
  const result = TopicConfigSchema.safeParse(raw);
  if (result.success) {
    parsed.push(result.data);
  } else {
    logger.error(`Invalid topic config: ${path}`, result.error.flatten());
  }
}

export const TOPICS = parsed.sort((a, b) => a.title['ru-RU'].localeCompare(b.title['ru-RU'], 'ru-RU'));

export function getTopic(topicId: string): TopicConfig | undefined {
  return TOPICS.find((topic) => topic.id === topicId);
}
