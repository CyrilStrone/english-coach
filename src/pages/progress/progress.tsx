import { ActivityStatusBadge } from '@local/components/activity-status-badge';
import { HistoryCard, HistoryRow } from '@local/components/history-row';
import { MasteryBadge } from '@local/components/mastery-badge';
import { PageHeader } from '@local/components/page-header';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Input } from '@local/components/ui/input';
import { Progress } from '@local/components/ui/progress';
import { fromSessionStatus } from '@local/features/activity/activity.status';
import { buildCardProgress, getOverallRecall, summarizeCardSessions } from '@local/features/cards/cards.progress';
import { buildTopicProgress } from '@local/features/progress/progress';
import { getOverallMastery, isReviewDue } from '@local/features/scoring/scoring';
import { useStorage } from '@local/features/storage/storage.provider';
import { TOPICS } from '@local/features/topics/topics.registry';
import { cn, formatDate, formatDuration, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate } from '@tanstack/react-router';
import {
  ArrowRight,
  BookOpenCheck,
  Brain,
  CalendarClock,
  ChartNoAxesColumn,
  Clock3,
  Gauge,
  Layers,
  type LucideIcon,
  Search,
} from 'lucide-react';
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
    <div className='flex h-8 items-end gap-1' aria-hidden='true'>
      {scores.slice(-8).map((score, index) => (
        <span
          className='w-1.5 rounded-sm bg-primary/25 last:bg-primary'
          key={`${score}-${index}`}
          style={{ height: `${Math.max(8, score)}%` }}
        />
      ))}
    </div>
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = 'default',
  className,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'warning';
  className?: string;
}) {
  return (
    <Card
      className={cn(
        'h-full justify-between gap-0 p-4',
        tone === 'warning' && 'border-warning/40 bg-warning/5',
        className,
      )}
    >
      <div className='flex items-start justify-between gap-2'>
        <div className='min-w-0'>
          <p className='text-[11px] font-medium tracking-wide text-muted-foreground uppercase'>{label}</p>
          <p className='mt-1 text-2xl font-semibold tabular-nums'>{value}</p>
        </div>
        <span
          className={cn(
            'flex size-8 shrink-0 items-center justify-center rounded-lg border bg-muted/40 text-muted-foreground',
            tone === 'warning' && 'border-warning/30 bg-warning/10 text-warning',
          )}
        >
          <Icon className='size-4' />
        </span>
      </div>
      {hint && <p className='mt-2 text-[11px] leading-4 text-muted-foreground'>{hint}</p>}
    </Card>
  );
}

export function PageProgress() {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'progress' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { t: tResult } = useTranslation('translation', { keyPrefix: 'result' });
  const { attempts, tests, cardSessions, theorySessions } = useStorage();
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: attempts }));
  const { data: testRows } = useLiveQuery((q) => q.from({ test: tests }));
  const { data: cardSessionRows } = useLiveQuery((q) => q.from({ cardSession: cardSessions }));
  const { data: theorySessionRows } = useLiveQuery((q) => q.from({ theorySession: theorySessions }));
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [topicLimit, setTopicLimit] = useState(6);
  const [attemptLimit, setAttemptLimit] = useState(8);
  const [cardLimit, setCardLimit] = useState(6);
  const [theoryLimit, setTheoryLimit] = useState(6);
  const [topicQuery, setTopicQuery] = useState('');
  const navigate = useNavigate();

  const allAttempts = useMemo(
    () =>
      [...(attemptRows ?? [])].sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()),
    [attemptRows],
  );
  const progress = useMemo(() => buildTopicProgress(TOPICS, allAttempts), [allAttempts]);
  const cardProgress = useMemo(() => buildCardProgress(TOPICS, cardSessionRows ?? []), [cardSessionRows]);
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
  const cardSessionList = useMemo(
    () =>
      [...(cardSessionRows ?? [])].sort(
        (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
      ),
    [cardSessionRows],
  );
  const theorySessionList = useMemo(
    () =>
      [...(theorySessionRows ?? [])].sort(
        (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
      ),
    [theorySessionRows],
  );
  const theorySummary = useMemo(() => {
    const completed = theorySessionList.filter((session) => session.status === 'completed');
    const score =
      completed.length > 0
        ? Math.round(completed.reduce((sum, session) => sum + session.score, 0) / completed.length)
        : null;

    return { sessions: theorySessionList.length, completed: completed.length, score };
  }, [theorySessionList]);

  const overall = getOverallMastery(
    allAttempts,
    TOPICS.map((topic) => topic.id),
  );
  const dueCount = progress.filter((item) => isReviewDue(item.nextReviewAt)).length;
  const selectedTopic = selectedTopicId ? TOPICS.find((topic) => topic.id === selectedTopicId) : null;
  const orderedTopics = useMemo(() => {
    const query = topicQuery.trim().toLowerCase();

    return [...progress]
      .filter((item) => {
        if (!query) return true;

        return (
          localizedText(item.topic.title, i18n.language).toLowerCase().includes(query) ||
          item.topic.id.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => {
        const priority = (status: string, count: number) => {
          if (status === 'due') return 0;
          if (status === 'needs_review') return 1;
          return count > 0 ? 2 : 3;
        };

        return priority(a.status, a.count) - priority(b.status, b.count);
      });
  }, [i18n.language, progress, topicQuery]);
  const visibleTopics = orderedTopics.slice(0, topicLimit);
  const filteredAttempts = selectedTopicId
    ? allAttempts.filter((attempt) => attempt.topicId === selectedTopicId)
    : allAttempts;
  const shownAttempts = filteredAttempts.slice(0, attemptLimit);
  const filteredCardSessions = selectedTopicId
    ? cardSessionList.filter((session) => session.topicIds.includes(selectedTopicId))
    : cardSessionList;
  const shownCardSessions = filteredCardSessions.slice(0, cardLimit);
  const filteredTheorySessions = selectedTopicId
    ? theorySessionList.filter((session) => session.topicId === selectedTopicId)
    : theorySessionList;
  const shownTheorySessions = filteredTheorySessions.slice(0, theoryLimit);
  const pendingTest = unfinishedTests[0];
  const latestAttempt = allAttempts[0];

  const toggleTopic = (topicId: string) => {
    setSelectedTopicId((current) => (current === topicId ? null : topicId));
  };

  return (
    <div className='space-y-6'>
      <PageHeader description={t('subtitle')} title={t('title')} />

      <div className='grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5'>
        <KpiCard
          hint={t('overallShort')}
          icon={Gauge}
          label={t('overall')}
          value={allAttempts.length === 0 ? '—' : `${overall}%`}
        />
        <KpiCard
          hint={t('dueHint')}
          icon={CalendarClock}
          label={t('due')}
          tone={dueCount > 0 ? 'warning' : 'default'}
          value={`${dueCount}`}
        />
        <KpiCard
          hint={
            latestAttempt
              ? formatDate(latestAttempt.completedAt, i18n.language, { dateStyle: 'medium' })
              : tCommon('noData')
          }
          icon={ChartNoAxesColumn}
          label={tCommon('attempts')}
          value={`${allAttempts.length}`}
        />
        <KpiCard
          hint={t('cardSessions', { count: cardSummary.sessions })}
          icon={Layers}
          label={t('cards')}
          value={overallRecall === null ? '—' : `${overallRecall}%`}
        />
        <KpiCard
          className='col-span-2 lg:col-span-1'
          hint={t('theorySessions', { count: theorySummary.completed })}
          icon={Brain}
          label={t('theory')}
          value={theorySummary.score === null ? '—' : `${theorySummary.score}%`}
        />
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
                    to='/tests/$testId'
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

      <div className='grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]'>
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <BookOpenCheck className='size-4 text-primary' />
              {t('topics')}
            </CardTitle>
            <CardDescription>{t('topicsHint')}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            <div className='relative'>
              <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                aria-label={t('searchTopics')}
                className='pl-9'
                onChange={(event) => {
                  setTopicQuery(event.target.value);
                  setTopicLimit(6);
                }}
                placeholder={t('searchTopics')}
                value={topicQuery}
              />
            </div>

            {visibleTopics.length === 0 ? (
              <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
                {t('noTopicsFound')}
              </p>
            ) : (
              visibleTopics.map((item) => {
                const active = selectedTopicId === item.topic.id;
                const cardStats = cardProgress.find((entry) => entry.topicId === item.topic.id);
                const statusLabel = item.status === 'due' ? t('due') : t(item.status);
                const best = item.best === null ? tCommon('noData') : `${item.best}%`;
                const last = item.lastScore === null ? tCommon('noData') : `${item.lastScore}%`;

                return (
                  <div
                    className={cn(
                      'rounded-2xl border transition-colors',
                      active ? 'border-primary/50 bg-accent/20' : 'bg-background hover:border-primary/30',
                    )}
                    key={item.topic.id}
                  >
                    <button
                      aria-expanded={active}
                      className='w-full p-4 text-left'
                      onClick={() => toggleTopic(item.topic.id)}
                      type='button'
                    >
                      <div className='flex items-start justify-between gap-4'>
                        <div className='min-w-0'>
                          <div className='flex flex-wrap items-center gap-2'>
                            <p className='truncate font-medium'>{localizedText(item.topic.title, i18n.language)}</p>
                            <Badge variant='outline'>{item.topic.level}</Badge>
                            <Badge variant={STATUS_VARIANT[item.status]}>{statusLabel}</Badge>
                          </div>
                          <p className='mt-1.5 text-xs text-muted-foreground'>
                            {t('last')}: <strong className='text-foreground'>{last}</strong>
                            {' · '}
                            {t('attemptsCount', { count: item.count })}
                            {cardStats && cardStats.cards > 0 && (
                              <>
                                {' · '}
                                {t('recall')}:{' '}
                                <strong className='text-foreground'>
                                  {cardStats.recall === null ? tCommon('noData') : `${cardStats.recall}%`}
                                </strong>
                              </>
                            )}
                          </p>
                        </div>
                        <div className='flex shrink-0 flex-col items-end gap-1.5'>
                          <MasteryBadge attempts={item.count} value={item.mastery} />
                          <MiniTrend scores={item.attempts.map((attempt) => attempt.totalScore)} />
                        </div>
                      </div>
                      <Progress className='mt-3 h-1.5' value={item.mastery ?? 0} />
                    </button>

                    {active && (
                      <div className='space-y-3 border-t p-4'>
                        <p className='text-sm leading-6 text-muted-foreground'>
                          {localizedText(item.topic.description, i18n.language)}
                        </p>
                        <div className='flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground'>
                          <span>
                            {t('best')}: <strong className='text-foreground'>{best}</strong>
                          </span>
                          {item.nextReviewAt && (
                            <span>
                              {t('nextReview')}:{' '}
                              <strong className='text-foreground'>
                                {formatDate(item.nextReviewAt, i18n.language, { dateStyle: 'medium' })}
                              </strong>
                            </span>
                          )}
                          {cardStats && cardStats.cards > 0 && (
                            <span>{t('cardsCount', { count: cardStats.cards })}</span>
                          )}
                        </div>
                        <div className='flex flex-wrap gap-2'>
                          <Button asChild size='sm'>
                            <Link search={{ type: 'test', topic: item.topic.id }} to='/tests'>
                              <BookOpenCheck />
                              {t('actions.test')}
                            </Link>
                          </Button>
                          <Button asChild size='sm' variant='outline'>
                            <Link search={{ type: 'cards', topic: item.topic.id }} to='/tests'>
                              <Layers />
                              {t('actions.cards')}
                            </Link>
                          </Button>
                          <Button asChild size='sm' variant='outline'>
                            <Link search={{ type: 'theory', topic: item.topic.id }} to='/tests'>
                              <Brain />
                              {t('actions.theory')}
                            </Link>
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {orderedTopics.length > topicLimit && (
              <Button
                className='w-full'
                onClick={() => setTopicLimit((value) => value + 6)}
                size='sm'
                type='button'
                variant='ghost'
              >
                {t('showMore')}
              </Button>
            )}

            <p className='pt-2 text-[11px] leading-4 text-muted-foreground'>{t('formula')}</p>
          </CardContent>
        </Card>

        <div className='space-y-6'>
          {selectedTopic && (
            <div className='flex items-center justify-between gap-3 rounded-xl border bg-card px-4 py-2'>
              <p className='min-w-0 truncate text-sm text-muted-foreground'>
                {t('filterTopic', { topic: localizedText(selectedTopic.title, i18n.language) })}
              </p>
              <Button onClick={() => setSelectedTopicId(null)} size='sm' variant='outline'>
                {t('allTopics')}
              </Button>
            </div>
          )}

          <HistoryCard
            description={selectedTopic ? localizedText(selectedTopic.title, i18n.language) : t('attemptsHint')}
            empty={
              allAttempts.length === 0 ? (pendingTest ? t('unfinished.pendingText') : t('noDataText')) : t('noAttempts')
            }
            emptyAction={
              allAttempts.length === 0 ? (
                <Button asChild size='sm'>
                  {pendingTest ? (
                    <Link params={{ testId: pendingTest.id }} to='/tests/$testId'>
                      {pendingTest.status === 'in_progress' ? t('unfinished.continue') : tCommon('start')}
                      <ArrowRight />
                    </Link>
                  ) : (
                    <Link to='/tests'>
                      {tCommon('generate')}
                      <ArrowRight />
                    </Link>
                  )}
                </Button>
              ) : undefined
            }
            footer={
              filteredAttempts.length > attemptLimit ? (
                <Button
                  className='mt-3 w-full'
                  onClick={() => setAttemptLimit((value) => value + 8)}
                  size='sm'
                  type='button'
                  variant='ghost'
                >
                  {t('showMore')}
                </Button>
              ) : undefined
            }
            icon={ChartNoAxesColumn}
            isEmpty={filteredAttempts.length === 0}
            title={t('attempts')}
          >
            {shownAttempts.map((attempt) => {
              const topic = TOPICS.find((item) => item.id === attempt.topicId);

              return (
                <HistoryRow
                  key={attempt.id}
                  meta={`${formatDate(attempt.completedAt, i18n.language, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })} · ${formatDuration(attempt.durationSec, i18n.language)}`}
                  onSelect={() =>
                    void navigate({ params: { attemptId: attempt.id }, to: '/progress/attempts/$attemptId' })
                  }
                  title={topic ? localizedText(topic.title, i18n.language) : attempt.topicId}
                  value={
                    <span className='text-right'>
                      <span className='block text-base font-semibold tabular-nums'>{attempt.totalScore}</span>
                      <span className='block text-[10px] text-muted-foreground'>
                        {tResult('writing')} {attempt.writingResult.score} · {tResult('cloze')}{' '}
                        {attempt.clozeResult.score}
                      </span>
                    </span>
                  }
                />
              );
            })}
          </HistoryCard>

          <HistoryCard
            description={t('cardsHistory.description')}
            empty={selectedTopic ? t('cardsHistory.emptyTopic') : t('cardsHistory.empty')}
            emptyAction={
              <Button asChild size='sm'>
                <Link
                  search={selectedTopicId ? { type: 'cards', topic: selectedTopicId } : { type: 'cards' }}
                  to='/tests'
                >
                  {t('cardsHistory.generate')}
                  <ArrowRight />
                </Link>
              </Button>
            }
            footer={
              filteredCardSessions.length > cardLimit ? (
                <Button
                  className='mt-3 w-full'
                  onClick={() => setCardLimit((value) => value + 6)}
                  size='sm'
                  type='button'
                  variant='ghost'
                >
                  {t('showMore')}
                </Button>
              ) : undefined
            }
            icon={Layers}
            isEmpty={filteredCardSessions.length === 0}
            title={t('cardsHistory.title')}
          >
            {shownCardSessions.map((session) => {
              const titles = session.topicIds
                .map((topicId) => TOPICS.find((topic) => topic.id === topicId))
                .filter((topic): topic is (typeof TOPICS)[number] => Boolean(topic))
                .map((topic) => localizedText(topic.title, i18n.language));
              const status = fromSessionStatus(session.status);

              return (
                <HistoryRow
                  badge={status === 'completed' ? undefined : <ActivityStatusBadge status={status} />}
                  key={session.id}
                  meta={
                    <>
                      {formatDate(session.completedAt, i18n.language, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                      {' · '}
                      {status === 'completed'
                        ? t('cardsCount', { count: session.cardCount })
                        : t('cardsHistory.progress', {
                            done: session.cardCount,
                            total: session.deck?.cards.length ?? session.cardCount,
                          })}
                    </>
                  }
                  onSelect={() =>
                    void navigate({ params: { sessionId: session.id }, to: '/progress/cards/$sessionId' })
                  }
                  title={session.mode === 'review' ? t('cardsHistory.review') : titles.join(', ') || session.mode}
                  value={
                    status === 'completed' ? (
                      <span className='text-sm font-semibold tabular-nums'>{session.score}%</span>
                    ) : undefined
                  }
                />
              );
            })}
          </HistoryCard>

          <HistoryCard
            description={t('theoryHistory.description')}
            empty={selectedTopic ? t('theoryHistory.emptyTopic') : t('theoryHistory.empty')}
            emptyAction={
              <Button asChild size='sm'>
                <Link
                  search={selectedTopicId ? { type: 'theory', topic: selectedTopicId } : { type: 'theory' }}
                  to='/tests'
                >
                  {t('theoryHistory.generate')}
                  <ArrowRight />
                </Link>
              </Button>
            }
            footer={
              filteredTheorySessions.length > theoryLimit ? (
                <Button
                  className='mt-3 w-full'
                  onClick={() => setTheoryLimit((value) => value + 6)}
                  size='sm'
                  type='button'
                  variant='ghost'
                >
                  {t('showMore')}
                </Button>
              ) : undefined
            }
            icon={Brain}
            isEmpty={filteredTheorySessions.length === 0}
            title={t('theoryHistory.title')}
          >
            {shownTheorySessions.map((session) => {
              const status = fromSessionStatus(session.status);

              return (
                <HistoryRow
                  badge={status === 'completed' ? undefined : <ActivityStatusBadge status={status} />}
                  key={session.id}
                  meta={
                    <>
                      {formatDate(session.completedAt, i18n.language, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                      {' · '}
                      {status === 'completed'
                        ? t('theoryHistory.tasks', { count: session.taskCount })
                        : t('theoryHistory.progress', {
                            done: session.results.length,
                            total: session.taskCount,
                          })}
                    </>
                  }
                  onSelect={() =>
                    void navigate({ params: { sessionId: session.id }, to: '/progress/theory/$sessionId' })
                  }
                  title={session.sectionTitle}
                  value={
                    status === 'completed' ? (
                      <span className='text-sm font-semibold tabular-nums'>{session.score}%</span>
                    ) : undefined
                  }
                />
              );
            })}
          </HistoryCard>
        </div>
      </div>
    </div>
  );
}
