import { MasteryBadge } from '@local/components/mastery-badge';
import { PageHeader } from '@local/components/page-header';
import { ScoreRing } from '@local/components/score-ring';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Progress } from '@local/components/ui/progress';
import { buildCardProgress, getOverallRecall, summarizeCardSessions } from '@local/features/cards/cards.progress';
import { buildTopicProgress } from '@local/features/progress/progress';
import { getOverallMastery, isReviewDue } from '@local/features/scoring/scoring';
import { useStorage } from '@local/features/storage/storage.provider';
import { TOPICS } from '@local/features/topics/topics.registry';
import { formatDate, formatDuration, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link } from '@tanstack/react-router';
import { ArrowRight, BookOpenCheck, CalendarClock, ChartNoAxesColumn, Clock3, Layers, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

const STATUS_VARIANT = {
  new: 'outline',
  needs_review: 'destructive',
  developing: 'warning',
  good: 'secondary',
  strong: 'default',
  mastered: 'success',
  due: 'warning',
} as const;

function MiniTrend({ scores }: { scores: number[] }) {
  if (scores.length === 0) return null;

  return (
    <div className='flex h-10 items-end gap-1' aria-hidden='true'>
      {scores.slice(-8).map((score, index) => (
        <span
          className='w-2 rounded-sm bg-primary/25 last:bg-primary'
          key={`${score}-${index}`}
          style={{ height: `${Math.max(8, score)}%` }}
        />
      ))}
    </div>
  );
}

export function PageProgress() {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'progress' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { t: tResult } = useTranslation('translation', { keyPrefix: 'result' });
  const { attempts, tests, cardSessions } = useStorage();
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: attempts }));
  const { data: testRows } = useLiveQuery((q) => q.from({ test: tests }));
  const { data: cardSessionRows } = useLiveQuery((q) => q.from({ cardSession: cardSessions }));
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

  const allAttempts = useMemo(
    () =>
      [...(attemptRows ?? [])].sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()),
    [attemptRows],
  );
  const progress = useMemo(() => buildTopicProgress(TOPICS, allAttempts), [allAttempts]);
  const cardProgress = useMemo(() => buildCardProgress(TOPICS, cardSessionRows ?? []), [cardSessionRows]);
  const cardProgressByTopic = useMemo(() => new Map(cardProgress.map((item) => [item.topicId, item])), [cardProgress]);
  const cardSummary = useMemo(() => summarizeCardSessions(cardSessionRows ?? []), [cardSessionRows]);
  const overallRecall = useMemo(() => getOverallRecall(cardProgress), [cardProgress]);
  const unfinishedTests = useMemo(
    () =>
      [...(testRows ?? [])]
        .filter((test) => test.status !== 'completed')
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5),
    [testRows],
  );
  const overall = getOverallMastery(
    allAttempts,
    TOPICS.map((topic) => topic.id),
  );
  const dueCount = progress.filter((item) => isReviewDue(item.nextReviewAt)).length;
  const visibleAttempts = selectedTopicId
    ? allAttempts.filter((attempt) => attempt.topicId === selectedTopicId)
    : allAttempts;
  const selectedTopic = selectedTopicId ? TOPICS.find((topic) => topic.id === selectedTopicId) : null;
  const pendingTest = unfinishedTests[0];

  return (
    <div className='space-y-8'>
      <PageHeader description={t('subtitle')} title={t('title')} />

      <div className='grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]'>
        <Card className='relative overflow-hidden'>
          <div className='surface-grid absolute inset-0 opacity-40' />
          <CardContent className='relative flex flex-col items-center gap-4 text-center'>
            <ScoreRing label={t('overall')} size={156} strokeWidth={12} value={overall} />
            <p className='max-w-[220px] text-xs leading-5 text-muted-foreground'>{t('overallHint')}</p>
            <div className='grid w-full grid-cols-2 gap-2 text-left'>
              <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-background/60 p-3'>
                <p className='flex items-center gap-1.5 text-[11px] leading-4 text-muted-foreground'>
                  <CalendarClock className='size-3.5 shrink-0' />
                  {t('dueShort')}
                </p>
                <p className='text-xl font-semibold tabular-nums'>{dueCount}</p>
              </div>
              <div className='flex min-h-16 flex-col justify-between rounded-xl border bg-background/60 p-3'>
                <p className='flex items-center gap-1.5 text-[11px] leading-4 text-muted-foreground'>
                  <ChartNoAxesColumn className='size-3.5 shrink-0' />
                  {tCommon('attempts')}
                </p>
                <p className='text-xl font-semibold tabular-nums'>{allAttempts.length}</p>
              </div>
              <div className='col-span-2 flex min-h-16 items-center justify-between gap-3 rounded-xl border bg-background/60 p-3'>
                <div>
                  <p className='flex items-center gap-1.5 text-[11px] leading-4 text-muted-foreground'>
                    <Layers className='size-3.5 shrink-0' />
                    {t('cards')}
                  </p>
                  <p className='mt-1 text-[11px] leading-4 text-muted-foreground'>
                    {t('cardSessions', { count: cardSummary.sessions })}
                  </p>
                </div>
                <p className='text-xl font-semibold tabular-nums'>
                  {overallRecall === null ? tCommon('noData') : `${overallRecall}%`}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <BookOpenCheck className='size-4 text-primary' />
              {t('topics')}
            </CardTitle>
            <CardDescription>{t('formula')}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            {progress.map((item) => {
              const active = selectedTopicId === item.topic.id;
              const cards = cardProgressByTopic.get(item.topic.id);
              return (
                <button
                  className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                    active ? 'border-primary/50 bg-accent/40' : 'hover:border-primary/30 hover:bg-accent/20'
                  }`}
                  key={item.topic.id}
                  onClick={() => setSelectedTopicId(active ? null : item.topic.id)}
                  type='button'
                >
                  <div className='flex items-start justify-between gap-4'>
                    <div className='min-w-0'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <p className='font-medium'>{localizedText(item.topic.title, i18n.language)}</p>
                        <Badge variant={STATUS_VARIANT[item.status]}>
                          {item.status === 'due' ? t('due') : t(item.status)}
                        </Badge>
                        <Badge variant='outline'>{item.topic.level}</Badge>
                      </div>
                      <p className='mt-1 text-sm leading-6 text-muted-foreground'>
                        {localizedText(item.topic.description, i18n.language)}
                      </p>
                      <div className='mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground'>
                        <span>
                          {t('best')}: <strong className='text-foreground'>{item.best ?? tCommon('noData')}</strong>
                        </span>
                        <span>
                          {t('last')}:{' '}
                          <strong className='text-foreground'>{item.lastScore ?? tCommon('noData')}</strong>
                        </span>
                        <span>{t('attemptsCount', { count: item.count })}</span>
                        {cards && cards.cards > 0 && (
                          <>
                            <span>
                              {t('recall')}:{' '}
                              <strong className='text-foreground'>
                                {cards.recall === null ? tCommon('noData') : `${cards.recall}%`}
                              </strong>
                            </span>
                            <span>{t('cardsCount', { count: cards.cards })}</span>
                          </>
                        )}
                        {item.nextReviewAt && (
                          <span>
                            {t('nextReview')}: {formatDate(item.nextReviewAt, i18n.language, { dateStyle: 'medium' })}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className='flex shrink-0 flex-col items-end gap-2'>
                      <MasteryBadge attempts={item.count} value={item.mastery} />
                      <MiniTrend scores={item.attempts.map((attempt) => attempt.totalScore)} />
                    </div>
                  </div>
                  <Progress className='mt-4 h-1.5' value={item.mastery ?? 0} />
                </button>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {unfinishedTests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <Clock3 className='size-4 text-primary' />
              {t('unfinished.title')}
            </CardTitle>
            <CardDescription>{t('unfinished.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className='divide-y'>
              {unfinishedTests.map((test) => {
                const topic = TOPICS.find((item) => item.id === test.topicId);
                const inProgress = test.status === 'in_progress';

                return (
                  <Link
                    className='flex items-center justify-between gap-3 py-3 transition-colors first:pt-0 last:pb-0 hover:text-primary'
                    key={test.id}
                    params={{ testId: test.id }}
                    to='/practice/$testId'
                  >
                    <div className='min-w-0'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <p className='truncate font-medium'>
                          {topic ? localizedText(topic.title, i18n.language) : test.title}
                        </p>
                        <Badge variant='outline'>{test.level}</Badge>
                        <Badge variant={inProgress ? 'warning' : 'secondary'}>
                          {inProgress ? t('unfinished.inProgress') : t('unfinished.ready')}
                        </Badge>
                      </div>
                      <p className='mt-1 text-xs text-muted-foreground'>
                        {formatDate(test.createdAt, i18n.language, { dateStyle: 'medium', timeStyle: 'short' })}
                      </p>
                    </div>
                    <span className='flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground'>
                      {inProgress ? t('unfinished.continue') : tCommon('start')}
                      <ArrowRight className='size-4' />
                    </span>
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className='flex-row items-start justify-between gap-4'>
          <div>
            <CardTitle>{selectedTopic ? localizedText(selectedTopic.title, i18n.language) : t('attempts')}</CardTitle>
            <CardDescription>{t('subtitle')}</CardDescription>
          </div>
          {selectedTopic && (
            <Button onClick={() => setSelectedTopicId(null)} size='sm' variant='outline'>
              {t('allTopics')}
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {allAttempts.length === 0 ? (
            <div className='flex flex-col items-center gap-4 rounded-2xl border border-dashed px-6 py-12 text-center'>
              <span className='flex size-12 items-center justify-center rounded-full bg-accent'>
                <Sparkles className='size-5 text-primary' />
              </span>
              <div>
                <p className='font-medium'>{t('noData')}</p>
                <p className='mt-1 text-sm text-muted-foreground'>
                  {pendingTest ? t('unfinished.pendingText') : t('noDataText')}
                </p>
              </div>
              <Button asChild>
                {pendingTest ? (
                  <Link params={{ testId: pendingTest.id }} to='/practice/$testId'>
                    {pendingTest.status === 'in_progress' ? t('unfinished.continue') : tCommon('start')}
                    <ArrowRight />
                  </Link>
                ) : (
                  <Link to='/practice'>
                    {tCommon('generate')}
                    <ArrowRight />
                  </Link>
                )}
              </Button>
            </div>
          ) : visibleAttempts.length === 0 ? (
            <p className='rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground'>
              {t('noAttempts')}
            </p>
          ) : (
            <div className='divide-y'>
              {visibleAttempts.map((attempt) => {
                const topic = TOPICS.find((item) => item.id === attempt.topicId);
                return (
                  <Link
                    className='flex flex-col gap-3 py-4 transition-colors first:pt-0 last:pb-0 hover:text-primary sm:flex-row sm:items-center sm:justify-between'
                    key={attempt.id}
                    params={{ attemptId: attempt.id }}
                    to='/progress/attempts/$attemptId'
                  >
                    <div className='min-w-0'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <p className='font-medium'>
                          {topic ? localizedText(topic.title, i18n.language) : attempt.topicId}
                        </p>
                        <Badge variant='outline'>{attempt.level}</Badge>
                      </div>
                      <p className='mt-1 text-xs text-muted-foreground'>
                        {formatDate(attempt.completedAt, i18n.language, { dateStyle: 'medium', timeStyle: 'short' })}
                        {' · '}
                        {formatDuration(attempt.durationSec)}
                        {' · '}
                        {attempt.model}
                      </p>
                    </div>
                    <div className='flex shrink-0 items-center gap-4'>
                      <div className='text-right text-xs text-muted-foreground'>
                        <p>
                          {tCommon('score')} <strong className='text-base text-foreground'>{attempt.totalScore}</strong>
                        </p>
                        <p>
                          {tResult('writing')}: {attempt.writingResult.score} · {tResult('cloze')}:{' '}
                          {attempt.clozeResult.score}
                        </p>
                      </div>
                      <ArrowRight className='size-4 text-muted-foreground' />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
