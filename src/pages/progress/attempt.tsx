import { PageHeader } from '@local/components/page-header';
import { ScoreRing } from '@local/components/score-ring';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Progress } from '@local/components/ui/progress';
import { Separator } from '@local/components/ui/separator';
import { useStorage } from '@local/features/storage/storage.provider';
import { parseSentence } from '@local/features/tests/cloze';
import { getTopic } from '@local/features/topics/topics.registry';
import { cn, formatDate, formatDuration, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, CalendarClock, Check, Lightbulb, Sparkles, Target, X } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export function PageAttempt() {
  const { attemptId } = useParams({ strict: false }) as { attemptId?: string };
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'result' });
  const { t: tProgress } = useTranslation('translation', { keyPrefix: 'progress' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { tests, attempts } = useStorage();
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: attempts }));
  const { data: testRows } = useLiveQuery((q) => q.from({ test: tests }));

  const attempt = useMemo(
    () => (attemptRows ?? []).find((row) => row.id === attemptId) ?? null,
    [attemptId, attemptRows],
  );
  const test = useMemo(
    () => (attempt ? ((testRows ?? []).find((row) => row.id === attempt.testId) ?? null) : null),
    [attempt, testRows],
  );
  const topic = attempt ? getTopic(attempt.topicId) : undefined;

  if (!attempt) {
    return (
      <Card className='mx-auto max-w-lg text-center'>
        <CardHeader>
          <CardTitle>{tProgress('attemptNotFound')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to='/progress'>{tProgress('back')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const delta = attempt.masteryBefore === null ? null : attempt.masteryAfter - attempt.masteryBefore;
  const writingTasks = test?.writingTasks ?? [];

  return (
    <div className='space-y-8'>
      <div>
        <Button asChild className='-ml-2 mb-4' size='sm' variant='ghost'>
          <Link to='/progress'>
            <ArrowLeft />
            {tProgress('back')}
          </Link>
        </Button>
        <PageHeader
          actions={
            <div className='flex flex-wrap items-center gap-2'>
              <Badge variant='outline'>{attempt.level}</Badge>
              <Badge variant='secondary'>{attempt.model}</Badge>
            </div>
          }
          description={`${t('attemptedAt', { date: formatDate(attempt.completedAt, i18n.language, { dateStyle: 'long', timeStyle: 'short' }) })} · ${t('duration', { duration: formatDuration(attempt.durationSec) })}`}
          eyebrow={topic ? localizedText(topic.title, i18n.language) : undefined}
          title={t('title')}
        />
      </div>

      <div className='grid grid-cols-1 items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]'>
        <Card>
          <CardContent className='flex flex-col items-start gap-5 text-left'>
            <ScoreRing label={t('score')} size={156} strokeWidth={12} value={attempt.totalScore} />
            <div className='w-full space-y-3 text-left'>
              {writingTasks.length > 0 && <ScoreLine label={t('writing')} value={attempt.writingResult.score} />}
              {attempt.clozeResult.total > 0 && <ScoreLine label={t('cloze')} value={attempt.clozeResult.score} />}
            </div>
            <Separator />
            <div className='w-full space-y-3 text-left'>
              <div className='flex items-center justify-between gap-3 text-sm'>
                <span className='text-muted-foreground'>{t('mastery')}</span>
                <span className='font-semibold'>
                  {attempt.masteryBefore ?? tCommon('noData')} → {attempt.masteryAfter}
                </span>
              </div>
              <div className='flex items-center justify-between gap-3 text-sm'>
                <span className='text-muted-foreground'>{t('masteryChange')}</span>
                {delta === null ? (
                  <Badge variant='secondary'>{t('firstAttempt')}</Badge>
                ) : (
                  <Badge variant={delta >= 0 ? 'success' : 'destructive'}>
                    {delta >= 0 ? '+' : ''}
                    {delta}
                  </Badge>
                )}
              </div>
              <div className='rounded-xl border bg-muted/30 p-3'>
                <p className='flex items-center gap-1.5 text-xs text-muted-foreground'>
                  <CalendarClock className='size-3.5' />
                  {t('nextReview')}
                </p>
                <p className='mt-1 text-sm font-medium'>
                  {formatDate(attempt.nextReviewAt, i18n.language, { dateStyle: 'long' })}
                </p>
                <p className='mt-1 text-[11px] text-muted-foreground'>
                  {t('reviewIn', { count: attempt.reviewDays })} ·{' '}
                  {writingTasks.length > 0 ? t('reviewExplanation') : t('reviewExplanationAuto')}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className='min-w-0 space-y-6'>
          <Card>
            <CardHeader>
              <CardTitle className='flex items-center gap-2'>
                <Sparkles className='size-4 text-primary' />
                {writingTasks.length > 0 ? t('summary') : t('summaryAuto')}
              </CardTitle>
            </CardHeader>
            <CardContent className='space-y-5'>
              <p className='text-sm leading-7'>{attempt.evaluation.summary}</p>
              {(attempt.evaluation.strengths.length > 0 || attempt.evaluation.improvements.length > 0) && (
                <div className='grid gap-4 sm:grid-cols-2'>
                  <div className='rounded-xl border border-success/25 bg-success/5 p-4'>
                    <p className='flex items-center gap-2 text-sm font-medium text-success'>
                      <Check className='size-4' />
                      {t('strengths')}
                    </p>
                    <ul className='mt-3 space-y-2 text-sm text-muted-foreground'>
                      {attempt.evaluation.strengths.map((item) => (
                        <li key={item} className='flex gap-2'>
                          <span className='mt-2 size-1 shrink-0 rounded-full bg-success' />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className='rounded-xl border border-warning/25 bg-warning/5 p-4'>
                    <p className='flex items-center gap-2 text-sm font-medium text-warning'>
                      <Lightbulb className='size-4' />
                      {t('improvements')}
                    </p>
                    <ul className='mt-3 space-y-2 text-sm text-muted-foreground'>
                      {attempt.evaluation.improvements.map((item) => (
                        <li key={item} className='flex gap-2'>
                          <span className='mt-2 size-1 shrink-0 rounded-full bg-warning' />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {writingTasks.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t('corrections')}</CardTitle>
                <CardDescription>{t('writing')}</CardDescription>
              </CardHeader>
              <CardContent className='space-y-5'>
                {writingTasks.length === 0 ? (
                  <p className='text-sm text-muted-foreground'>{tProgress('noAttempts')}</p>
                ) : (
                  writingTasks.map((task, index) => {
                    const result = attempt.writingResult.tasks.find((item) => item.taskId === task.id);
                    if (!result) return null;
                    return (
                      <div className='rounded-2xl border p-4' key={task.id}>
                        <div className='flex flex-wrap items-center justify-between gap-2'>
                          <Badge variant='outline'>
                            {t('task')} {index + 1}
                          </Badge>
                          <div className='flex items-center gap-2'>
                            <Badge variant='secondary'>
                              <Target className='size-3' />
                              {result.targetUse}
                            </Badge>
                            <Badge variant='secondary'>{result.grammar}</Badge>
                            <Badge
                              variant={result.score >= 70 ? 'success' : result.score >= 40 ? 'warning' : 'destructive'}
                            >
                              {result.score}/100
                            </Badge>
                          </div>
                        </div>
                        <p className='mt-3 font-serif text-sm leading-6 text-muted-foreground'>{task.situation}</p>
                        <div className='mt-3 grid gap-3 md:grid-cols-2'>
                          <div className='rounded-xl bg-muted/40 p-3'>
                            <p className='text-[11px] font-medium tracking-wide text-muted-foreground uppercase'>
                              {t('yourAnswer')}
                            </p>
                            <p className='mt-1 whitespace-pre-wrap text-sm leading-6'>
                              {attempt.answers.writing[task.id] || tCommon('noAnswer')}
                            </p>
                          </div>
                          <div className='rounded-xl border border-success/20 bg-success/5 p-3'>
                            <p className='text-[11px] font-medium tracking-wide text-success uppercase'>
                              {t('corrected')}
                            </p>
                            <p className='mt-1 whitespace-pre-wrap text-sm leading-6'>
                              {result.corrected || tCommon('noData')}
                            </p>
                          </div>
                        </div>
                        {result.feedback && (
                          <p className='mt-3 text-sm leading-6 text-muted-foreground'>{result.feedback}</p>
                        )}
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          )}

          {test && test.clozeExercises.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>{t('clozeDetails')}</CardTitle>
                <CardDescription>{t('cloze')}</CardDescription>
              </CardHeader>
              <CardContent className='space-y-6'>
                {test?.clozeExercises.map((exercise, exerciseIndex) => {
                  const items = attempt.clozeResult.items.filter((item) => item.exerciseId === exercise.id);
                  return (
                    <div className='space-y-3' key={exercise.id}>
                      <div className='flex items-center gap-2'>
                        <Badge variant='outline'>{tProgress('exercise', { number: exerciseIndex + 1 })}</Badge>
                        <Badge variant={items.every((item) => item.correct) ? 'success' : 'warning'}>
                          {items.filter((item) => item.correct).length}/{items.length}
                        </Badge>
                      </div>
                      <div className='prose-test space-y-3 rounded-xl bg-muted/25 p-4'>
                        {exercise.sentences.map((sentence) => (
                          <p key={sentence.id}>
                            {parseSentence(sentence.text).map((segment, index) => {
                              if (segment.type === 'text')
                                return <span key={`${sentence.id}-t-${index}`}>{segment.value}</span>;
                              const item = items.find((result) => result.blankId === segment.id);
                              return (
                                <span
                                  className={cn(
                                    'mx-1 inline-flex rounded-md border px-1.5 py-0.5 text-sm font-medium',
                                    item?.correct
                                      ? 'border-success/30 bg-success/10 text-success'
                                      : 'border-destructive/30 bg-destructive/10 text-destructive',
                                  )}
                                  key={`${sentence.id}-${segment.id}`}
                                >
                                  {item?.given || tCommon('noAnswer')}
                                </span>
                              );
                            })}
                          </p>
                        ))}
                      </div>
                      <div className='space-y-2'>
                        {items.map((item) => (
                          <div className='flex items-start gap-2 text-sm' key={item.blankId}>
                            {item.correct ? (
                              <Check className='mt-0.5 size-4 shrink-0 text-success' />
                            ) : (
                              <X className='mt-0.5 size-4 shrink-0 text-destructive' />
                            )}
                            <div>
                              <span className={item.correct ? 'text-success' : 'text-destructive'}>
                                {item.correct ? t('correct') : t('incorrect')}
                              </span>
                              {!item.correct && (
                                <span className='text-muted-foreground'>
                                  {' '}
                                  · {t('expected')}: <strong className='text-foreground'>{item.expected}</strong>
                                </span>
                              )}
                              <p className='mt-0.5 text-xs text-muted-foreground'>{item.explanation}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                      {exerciseIndex < (test?.clozeExercises.length ?? 0) - 1 && <Separator />}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          <div className='flex flex-wrap gap-2'>
            <Button asChild>
              <Link to='/tests'>
                <Sparkles />
                {t('newTest')}
              </Link>
            </Button>
            <Button asChild variant='outline'>
              <Link to='/progress'>
                {t('toProgress')}
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ScoreLine({ label, value }: { label: string; value: number }) {
  return (
    <div className='space-y-1.5'>
      <div className='flex items-center justify-between gap-3 text-sm'>
        <span className='text-muted-foreground'>{label}</span>
        <span className='font-medium tabular-nums'>{value}</span>
      </div>
      <Progress className='h-1.5' value={value} />
    </div>
  );
}
