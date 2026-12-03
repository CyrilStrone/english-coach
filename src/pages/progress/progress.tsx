import { PageHeader } from '@local/components/page-header';
import { StatGrid } from '@local/components/stat-grid';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Input } from '@local/components/ui/input';
import { Progress } from '@local/components/ui/progress';
import { isReviewDue, latestReviewForEntry } from '@local/features/packs/packs.review';
import type { TestMode } from '@local/features/packs/packs.schema';
import { groupTitle, selectCurrentAttempts } from '@local/features/packs/packs.selectors';
import { useStorage } from '@local/features/storage/storage.provider';
import { useSubject } from '@local/features/subjects/subject.provider';
import { cn, formatDate } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link } from '@tanstack/react-router';
import { Activity, BookOpen, Brain, CalendarClock, ChartNoAxesColumn, Gauge, Layers, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

const MODES: TestMode[] = ['test', 'cards', 'theory-review'];
const MODE_ICONS = { cards: Layers, test: BookOpen, 'theory-review': Brain } as const;
const STATUS_VARIANT = {
  developing: 'secondary',
  good: 'secondary',
  mastered: 'success',
  needs_review: 'warning',
  new: 'outline',
  strong: 'default',
} as const;

function masteryStatus(value: number | null) {
  if (value === null) return 'new';
  if (value >= 90) return 'mastered';
  if (value >= 75) return 'strong';
  if (value >= 60) return 'good';
  if (value >= 40) return 'developing';
  return 'needs_review';
}

function MiniTrend({ scores }: { scores: number[] }) {
  if (scores.length === 0) return <span className='text-xs text-muted-foreground'>—</span>;

  return (
    <div aria-hidden='true' className='flex h-8 items-end gap-1'>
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

export function PageProgress() {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'progress' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { activePack } = useSubject();
  const { packAttempts, packTestSets } = useStorage();
  const { data: testSetRows } = useLiveQuery((q) => q.from({ testSet: packTestSets }));
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: packAttempts }));
  const [query, setQuery] = useState('');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(6);

  const attemptRowsList = attemptRows ?? [];
  const testSetRowsList = testSetRows ?? [];
  const attempts = useMemo(
    () =>
      selectCurrentAttempts(attemptRowsList, testSetRowsList, activePack?.id).sort(
        (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
      ),
    [activePack?.id, attemptRowsList, testSetRowsList],
  );

  const groupOrder = useMemo(
    () => new Map([...(activePack?.config.groups ?? [])].sort((a, b) => a.order - b.order).map((g, i) => [g.id, i])),
    [activePack],
  );

  const groupTitles = useMemo(
    () => new Map((activePack?.config.groups ?? []).map((group) => [group.id, groupTitle(group)])),
    [activePack],
  );

  const allEntries = useMemo(
    () =>
      [...(activePack?.config.catalog ?? [])]
        .map((entry) => {
          const entryAttempts = attempts.filter((attempt) => attempt.entryId === entry.id);
          const entrySets = testSetRowsList.filter((set) => set.packId === activePack?.id && set.entryId === entry.id);
          const mastery = entryAttempts[0]?.score ?? null;
          const review = latestReviewForEntry(entryAttempts, entry.id);

          return {
            due: isReviewDue(review),
            entry,
            entryAttempts,
            entrySets,
            mastery,
            nextReviewAt: review?.dueAt ?? null,
            trend: entryAttempts
              .slice(0, 8)
              .reverse()
              .map((attempt) => attempt.score),
          };
        })
        .sort((a, b) => {
          if (a.due !== b.due) return a.due ? -1 : 1;

          const aMastery = a.mastery ?? Number.POSITIVE_INFINITY;
          const bMastery = b.mastery ?? Number.POSITIVE_INFINITY;
          if (aMastery !== bMastery) return aMastery - bMastery;

          const group = (groupOrder.get(a.entry.group) ?? 0) - (groupOrder.get(b.entry.group) ?? 0);
          return group || a.entry.order - b.entry.order || a.entry.title.localeCompare(b.entry.title, 'ru');
        }),
    [activePack, attempts, groupOrder, testSetRowsList],
  );

  const entries = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return allEntries;

    return allEntries.filter(
      ({ entry }) =>
        entry.title.toLowerCase().includes(normalized) ||
        entry.description.toLowerCase().includes(normalized) ||
        entry.id.toLowerCase().includes(normalized),
    );
  }, [allEntries, query]);

  const studied = allEntries.filter((item) => item.mastery !== null);
  const dueTopics = allEntries.filter((item) => item.due);
  const average =
    attempts.length > 0 ? Math.round(attempts.reduce((sum, item) => sum + item.score, 0) / attempts.length) : null;
  const mastery =
    studied.length > 0
      ? Math.round(studied.reduce((sum, item) => sum + (item.mastery ?? 0), 0) / studied.length)
      : null;

  const modeStats = MODES.map((mode) => {
    const sets = testSetRowsList.filter((set) => set.packId === activePack?.id && set.data.mode === mode);
    const modeAttempts = attempts.filter((attempt) => attempt.mode === mode);

    return {
      average:
        modeAttempts.length > 0
          ? Math.round(modeAttempts.reduce((sum, attempt) => sum + attempt.score, 0) / modeAttempts.length)
          : null,
      attempts: modeAttempts.length,
      mode,
      sets: sets.length,
    };
  });

  if (!activePack) return null;

  const entryTitle = (entryId: string) => {
    const entry = activePack.config.catalog.find((item) => item.id === entryId);
    return entry ? entry.title : entryId;
  };

  return (
    <div className='space-y-6'>
      <PageHeader description={t('subtitle')} eyebrow={activePack.title} title={t('title')} />

      <StatGrid
        items={[
          {
            hint: t('masteryHint'),
            icon: Gauge,
            label: t('mastery'),
            value: mastery === null ? '—' : `${mastery}%`,
          },
          {
            hint: t('overallHint'),
            icon: ChartNoAxesColumn,
            label: t('average'),
            value: average === null ? '—' : `${average}%`,
          },
          {
            hint: t('dueHint'),
            icon: CalendarClock,
            label: t('due'),
            tone: dueTopics.length > 0 ? 'warning' : 'default',
            value: `${dueTopics.length}`,
          },
          {
            hint: t('attemptsHint'),
            icon: Activity,
            label: tCommon('attempts'),
            value: `${attempts.length}`,
          },
          {
            hint: t('studiedHint'),
            icon: Layers,
            label: t('studied'),
            value: `${studied.length}/${activePack.config.catalog.length}`,
          },
        ]}
      />

      <div className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]'>
        <Card className='min-w-0 gap-4 p-5'>
          <CardHeader>
            <CardTitle>{t('topics')}</CardTitle>
            <CardDescription>{t('topicsHint')}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            {dueTopics.length > 0 && (
              <div className='rounded-xl border border-warning/40 bg-warning/5 p-3'>
                <div className='flex items-center gap-2 text-sm font-medium text-warning'>
                  <CalendarClock className='size-4' />
                  {t('dueCount', { count: dueTopics.length })}
                </div>
                <div className='mt-2 space-y-2'>
                  {dueTopics.slice(0, 3).map(({ entry, nextReviewAt: dueAt }) => (
                    <div className='flex items-center justify-between gap-3' key={entry.id}>
                      <div className='min-w-0'>
                        <p className='truncate text-sm'>{entry.title}</p>
                        {dueAt && (
                          <p className='text-xs text-muted-foreground'>
                            {t('reviewDate', {
                              date: formatDate(dueAt, i18n.language, { dateStyle: 'medium' }),
                            })}
                          </p>
                        )}
                      </div>
                      <Button asChild size='sm' variant='outline'>
                        <Link params={{ entryId: entry.id }} search={{ type: 'cards' }} to='/catalog/$entryId'>
                          {t('dueAction')}
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className='relative'>
              <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                aria-label={t('searchTopics')}
                className='pl-9'
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisibleLimit(6);
                }}
                placeholder={t('searchTopics')}
                value={query}
              />
            </div>

            {entries.length === 0 ? (
              <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
                {t('noTopicsFound')}
              </p>
            ) : (
              <>
                {entries
                  .slice(0, visibleLimit)
                  .map(({ due, entry, entryAttempts, entrySets, mastery: entryMastery, nextReviewAt, trend }) => {
                    const active = selectedEntryId === entry.id;
                    const last = entryAttempts[0];
                    const status = masteryStatus(entryMastery);

                    return (
                      <div
                        className={cn(
                          'rounded-2xl border transition-colors',
                          active ? 'border-primary/50 bg-accent/20' : 'bg-background hover:border-primary/30',
                        )}
                        key={entry.id}
                      >
                        <button
                          aria-expanded={active}
                          className='w-full p-4 text-left'
                          onClick={() => setSelectedEntryId(active ? null : entry.id)}
                          type='button'
                        >
                          <div className='flex items-start justify-between gap-4'>
                            <div className='min-w-0'>
                              <div className='flex flex-wrap items-center gap-2'>
                                <p className='truncate font-medium'>{entry.title}</p>
                                <Badge variant='outline'>{groupTitles.get(entry.group) ?? entry.group}</Badge>
                                <Badge variant={due ? 'warning' : STATUS_VARIANT[status]}>
                                  {due ? t('due') : t(status)}
                                </Badge>
                              </div>
                              <p className='mt-1.5 text-xs text-muted-foreground'>
                                {t('last')}:{' '}
                                <strong className='text-foreground'>
                                  {last ? `${last.score}%` : tCommon('noData')}
                                </strong>
                                {' · '}
                                {t('attemptsCount', { count: entryAttempts.length })}
                                {' · '}
                                {t('setsCount', { count: entrySets.length })}
                                {nextReviewAt ? (
                                  <>
                                    {' · '}
                                    {t('reviewDate', {
                                      date: formatDate(nextReviewAt, i18n.language, { dateStyle: 'medium' }),
                                    })}
                                  </>
                                ) : null}
                              </p>
                            </div>
                            <div className='flex shrink-0 flex-col items-end gap-1.5'>
                              <span className='text-[10px] leading-none font-medium tracking-wide text-muted-foreground uppercase'>
                                {t('mastery')}
                              </span>
                              <span
                                className='text-lg leading-none font-semibold tabular-nums'
                                title={t('topicMasteryHint')}
                              >
                                {entryMastery === null ? '—' : `${entryMastery}%`}
                              </span>
                              <MiniTrend scores={trend} />
                            </div>
                          </div>
                          <Progress className='mt-3 h-1.5' value={entryMastery ?? 0} />
                        </button>

                        {active && (
                          <div className='space-y-3 border-t p-4'>
                            <p className='text-sm leading-6 text-muted-foreground'>{entry.description}</p>
                            <div className='flex flex-wrap gap-2'>
                              {MODES.map((mode) => {
                                const Icon = MODE_ICONS[mode];

                                return (
                                  <Button asChild key={mode} size='sm' variant='outline'>
                                    <Link params={{ entryId: entry.id }} search={{ type: mode }} to='/catalog/$entryId'>
                                      <Icon />
                                      {t(`mode.${mode}`)}
                                    </Link>
                                  </Button>
                                );
                              })}
                              <Button asChild size='sm' variant='ghost'>
                                <Link params={{ entryId: entry.id }} to='/theory/$entryId'>
                                  <BookOpen />
                                  {t('viewTopic')}
                                </Link>
                              </Button>
                            </div>
                            {entrySets.length === 0 && (
                              <p className='text-xs text-muted-foreground'>{t('noSetsHint')}</p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                {entries.length > visibleLimit && (
                  <Button
                    className='w-full'
                    onClick={() => setVisibleLimit((value) => value + 6)}
                    size='sm'
                    type='button'
                    variant='ghost'
                  >
                    {t('showMore')}
                  </Button>
                )}
              </>
            )}
          </CardContent>
        </Card>

        <div className='min-w-0 space-y-6'>
          <Card className='gap-4 p-5'>
            <CardHeader>
              <CardTitle>{t('modesTitle')}</CardTitle>
              <CardDescription>{t('modesHint')}</CardDescription>
            </CardHeader>
            <CardContent className='divide-y'>
              {modeStats.map(({ average: modeAverage, attempts: modeAttempts, mode, sets }) => {
                const Icon = MODE_ICONS[mode];

                return (
                  <div className='flex items-center gap-3 py-3 first:pt-0 last:pb-0' key={mode}>
                    <span className='flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/40 text-muted-foreground'>
                      <Icon className='size-4' />
                    </span>
                    <div className='min-w-0 flex-1'>
                      <p className='truncate text-sm font-medium'>{t(`mode.${mode}`)}</p>
                      <p className='mt-0.5 text-xs text-muted-foreground'>
                        {t('attemptsCount', { count: modeAttempts })} · {t('setsCount', { count: sets })}
                      </p>
                    </div>
                    <span className='text-sm font-semibold tabular-nums'>
                      {modeAverage === null ? '—' : `${modeAverage}%`}
                    </span>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card className='gap-4 p-5'>
            <CardHeader>
              <CardTitle>{t('recent')}</CardTitle>
              <CardDescription>{t('recentHint')}</CardDescription>
            </CardHeader>
            <CardContent>
              {attempts.length === 0 ? (
                <div className='space-y-3 rounded-xl border border-dashed p-5 text-center'>
                  <p className='text-sm font-medium'>{t('noData')}</p>
                  <p className='text-xs leading-5 text-muted-foreground'>{t('emptyHint')}</p>
                  <Button asChild size='sm'>
                    <Link to='/catalog'>{t('startNow')}</Link>
                  </Button>
                </div>
              ) : (
                <div className='divide-y'>
                  {attempts.slice(0, 10).map((attempt) => (
                    <Link
                      className='flex items-center justify-between gap-3 py-3 text-sm transition-colors first:pt-0 last:pb-0 hover:text-primary'
                      key={attempt.id}
                      params={{ entryId: attempt.entryId }}
                      search={{ type: attempt.mode }}
                      to='/catalog/$entryId'
                    >
                      <span className='min-w-0'>
                        <span className='block truncate font-medium'>{entryTitle(attempt.entryId)}</span>
                        <span className='mt-0.5 block text-xs text-muted-foreground'>
                          {t(`mode.${attempt.mode}`)} ·{' '}
                          {formatDate(attempt.completedAt, i18n.language, { dateStyle: 'medium' })}
                        </span>
                      </span>
                      <Badge variant='secondary'>{attempt.score}%</Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
