import { ResultShell } from '@local/components/result-shell';
import { Badge } from '@local/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@local/components/ui/card';
import type { TheorySession, TheoryTask } from '@local/features/theory-drills/theory-drill.schema';
import { getTopic } from '@local/features/topics/topics.registry';
import { formatDate, formatDuration, localizedText } from '@local/lib/utils';

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

function taskLabel(type: TheoryTask['type']) {
  if (type === 'cloze') return 'cloze';
  if (type === 'transform') return 'transform';
  if (type === 'rule') return 'rule';
  return 'explain';
}

export function TheoryResult({
  session,
  actions,
  aggregate,
}: {
  session: TheorySession;
  actions?: ReactNode;
  aggregate?: ReactNode;
}) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'theoryDrill' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const topic = getTopic(session.topicId);
  const isComplete = session.status === 'completed';
  const progress = Math.round((session.results.length / Math.max(1, session.taskCount)) * 100);

  return (
    <ResultShell
      description={`${formatDate(session.completedAt, i18n.language, { dateStyle: 'medium', timeStyle: 'short' })}${session.durationSec > 0 ? ` · ${formatDuration(session.durationSec, i18n.language)}` : ''}`}
      eyebrow={topic ? localizedText(topic.title, i18n.language) : undefined}
      meta={[session.providerLabel, session.model].filter(Boolean).join(' · ') || undefined}
      score={isComplete ? session.score : progress}
      scoreLabel={isComplete ? t('result.score') : t('result.progress')}
      stats={
        <div className='w-full space-y-2 text-left'>
          <p className='text-sm font-medium'>
            {isComplete
              ? t('result.correct', { correct: session.correctCount, total: session.taskCount })
              : t('result.progressCount', { done: session.results.length, total: session.taskCount })}
          </p>
          <p className='text-xs leading-5 text-muted-foreground'>{session.sectionTitle}</p>
        </div>
      }
      title={
        isComplete
          ? t('result.title')
          : session.status === 'created'
            ? t('result.createdTitle')
            : t('result.unfinishedTitle')
      }
    >
      <Card>
        <CardHeader>
          <CardTitle>{t('result.tasks')}</CardTitle>
        </CardHeader>
        <CardContent className='space-y-2'>
          {session.tasks.map((task, index) => {
            const result = session.results.find((item) => item.taskId === task.id);

            return (
              <div className='rounded-xl border p-3' key={task.id}>
                <div className='flex items-center justify-between gap-2'>
                  <p className='text-sm font-medium'>
                    {index + 1}. {t(`result.${taskLabel(task.type)}`)}
                  </p>
                  <Badge
                    variant={
                      result ? (result.correct ? 'success' : result.score > 0 ? 'warning' : 'destructive') : 'outline'
                    }
                  >
                    {result ? `${result.score}%` : tCommon('noData')}
                  </Badge>
                </div>
                <p className='mt-1 line-clamp-2 text-sm text-muted-foreground'>
                  {task.type === 'cloze'
                    ? task.sentence.replace('{{blank}}', '___')
                    : task.type === 'transform'
                      ? task.source
                      : task.type === 'rule'
                        ? task.instruction
                        : task.prompt}
                </p>
                {result?.type === 'explain' && result.missingPoints.length > 0 && (
                  <p className='mt-1 text-xs text-muted-foreground'>
                    {t('session.missing')}: {result.missingPoints.join(' · ')}
                  </p>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {aggregate}

      {actions && <div className='flex flex-col gap-2 sm:flex-row sm:justify-end'>{actions}</div>}
    </ResultShell>
  );
}
