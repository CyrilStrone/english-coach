import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { useStorage } from '@local/features/storage/storage.provider';
import { getTopicTheory } from '@local/features/theory/theory.registry';
import { splitTheorySections } from '@local/features/theory/theory.sections';
import { buildTheoryTopicSummary } from '@local/features/theory-drills/theory.progress';
import { TheoryResult } from '@local/features/theory-drills/theory-result';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, Play, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function PageTheorySession() {
  const { sessionId } = useParams({ strict: false }) as { sessionId?: string };
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'progress.theoryHistory' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { t: tDrill } = useTranslation('translation', { keyPrefix: 'theoryDrill' });
  const { theorySessions } = useStorage();
  const { data: sessionRows } = useLiveQuery((q) => q.from({ theorySession: theorySessions }));

  const session = (sessionRows ?? []).find((row) => row.id === sessionId);

  if (!session) {
    return (
      <Card className='mx-auto max-w-lg'>
        <CardHeader>
          <CardTitle>{t('notFound')}</CardTitle>
          <CardDescription>{t('notFoundText')}</CardDescription>
        </CardHeader>
        <CardContent className='flex flex-wrap gap-2'>
          <Button asChild>
            <Link to='/progress'>{tCommon('back')}</Link>
          </Button>
          <Button asChild variant='outline'>
            <Link search={{ type: 'theory' }} to='/tests'>
              {t('generate')}
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const topicSessions = (sessionRows ?? []).filter((row) => row.topicId === session.topicId);
  const sections = splitTheorySections(getTopicTheory(session.topicId, i18n.language));
  const summary = buildTheoryTopicSummary({
    sections,
    sessions: topicSessions,
    currentStatus: session.status,
  });

  const aggregate =
    summary.showAggregate && sections.length > 0 ? (
      <Card className='border-primary/25 bg-accent/20'>
        <CardContent className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          <div>
            <p className='font-medium'>{t('aggregate.title')}</p>
            <p className='mt-1 text-sm text-muted-foreground'>
              {t('aggregate.text', {
                done: summary.completedSections,
                total: sections.length,
                score: summary.averageScore === null ? '—' : `${summary.averageScore}%`,
              })}
            </p>
          </div>
          {summary.allDone ? (
            <Badge variant='success'>{t('aggregate.allDone')}</Badge>
          ) : summary.nextSection ? (
            <Button asChild size='sm'>
              <Link search={{ type: 'theory', topic: session.topicId, start: summary.nextSection.id }} to='/tests'>
                {t('aggregate.next')}
                <ArrowRight />
              </Link>
            </Button>
          ) : null}
        </CardContent>
      </Card>
    ) : null;

  return (
    <div className='space-y-6'>
      <div>
        <Button asChild className='-ml-2' size='sm' variant='ghost'>
          <Link to='/progress'>
            <ArrowLeft />
            {tCommon('back')}
          </Link>
        </Button>
      </div>

      <TheoryResult
        actions={
          <>
            <Button asChild variant='outline'>
              <Link search={{ type: 'theory', topic: session.topicId }} to='/tests'>
                {tDrill('result.setup')}
              </Link>
            </Button>
            {session.status === 'completed' ? (
              <Button asChild>
                <Link search={{ type: 'theory', topic: session.topicId, replay: session.id }} to='/tests'>
                  <RotateCcw />
                  {tDrill('result.again')}
                </Link>
              </Button>
            ) : (
              <Button asChild>
                <Link search={{ type: 'theory', topic: session.topicId, session: session.id }} to='/tests'>
                  <Play />
                  {tDrill('result.continue')}
                </Link>
              </Button>
            )}
          </>
        }
        aggregate={aggregate}
        session={session}
      />
    </div>
  );
}
