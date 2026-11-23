import { MasteryBadge } from '@local/components/mastery-badge';
import { PageHeader } from '@local/components/page-header';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Separator } from '@local/components/ui/separator';
import { buildTopicProgressMap } from '@local/features/progress/progress';
import { useStorage } from '@local/features/storage/storage.provider';
import { getTopicTheory } from '@local/features/theory/theory.registry';
import { estimateReadingMinutes } from '@local/features/theory/theory.utils';
import { TOPICS } from '@local/features/topics/topics.registry';
import { TOPIC_LEVELS, type TopicConfig } from '@local/features/topics/topics.schema';
import { localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link } from '@tanstack/react-router';
import { ArrowRight, BookOpen, Clock3 } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

function TheoryTopicCard({
  topic,
  mastery,
  attempts,
}: {
  topic: TopicConfig;
  mastery: number | null;
  attempts: number;
}) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'theory' });
  const markdown = getTopicTheory(topic.id, i18n.language);
  const minutes = estimateReadingMinutes(markdown);

  return (
    <Card className='group flex flex-col transition-colors hover:border-primary/40'>
      <CardHeader>
        <div className='mb-2 flex items-start justify-between gap-3'>
          <span className='flex size-10 items-center justify-center rounded-xl bg-accent text-primary'>
            <BookOpen className='size-5' />
          </span>
          <div className='flex flex-col items-end gap-2'>
            <Badge variant='secondary'>
              <Clock3 className='size-3' />
              {t('readTime', { count: minutes })}
            </Badge>
            <MasteryBadge attempts={attempts} value={mastery} />
          </div>
        </div>
        <CardTitle className='text-xl'>{localizedText(topic.title, i18n.language)}</CardTitle>
        <CardDescription className='leading-6'>{localizedText(topic.description, i18n.language)}</CardDescription>
      </CardHeader>
      <CardContent className='mt-auto space-y-4'>
        <div className='flex flex-wrap gap-1.5'>
          {topic.rules.map((rule) => (
            <Badge key={rule.id} variant='outline'>
              {rule.name}
            </Badge>
          ))}
        </div>
        <Button asChild className='w-full'>
          <Link params={{ topicId: topic.id }} to='/theory/$topicId'>
            {t('open')}
            <ArrowRight />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

export function PageTheory() {
  const { t } = useTranslation('translation', { keyPrefix: 'theory' });
  const { attempts } = useStorage();
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: attempts }));
  const masteryByTopic = useMemo(() => buildTopicProgressMap(TOPICS, attemptRows ?? []), [attemptRows]);
  const groups = TOPIC_LEVELS.map((level) => ({
    level,
    topics: TOPICS.filter((topic) => topic.level === level),
  })).filter((group) => group.topics.length > 0);

  return (
    <div className='space-y-8'>
      <PageHeader description={t('subtitle')} title={t('title')} />

      {groups.length === 0 ? (
        <Card>
          <CardContent className='py-12 text-center text-sm text-muted-foreground'>{t('noTopics')}</CardContent>
        </Card>
      ) : (
        <div className='space-y-10'>
          {groups.map((group) => (
            <section className='space-y-4' key={group.level}>
              <div className='flex items-center gap-3'>
                <h2 className='text-2xl font-semibold tracking-tight'>{group.level}</h2>
                <Separator className='flex-1' />
                <Badge variant='outline'>{group.topics.length}</Badge>
              </div>
              <div className='grid gap-5 md:grid-cols-2'>
                {group.topics.map((topic) => (
                  <TheoryTopicCard
                    attempts={masteryByTopic.get(topic.id)?.count ?? 0}
                    key={topic.id}
                    mastery={masteryByTopic.get(topic.id)?.mastery ?? null}
                    topic={topic}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
