import { PageHeader } from '@local/components/page-header';
import { StatGrid } from '@local/components/stat-grid';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { useStorage } from '@local/features/storage/storage.provider';
import { formatDate, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link } from '@tanstack/react-router';
import { BookOpenCheck, ChartNoAxesColumn, Gauge, Layers, Target } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export function PageProgress() {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'progress' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { packAttempts, packTestSets, packs } = useStorage();
  const { data: packRows } = useLiveQuery((q) => q.from({ pack: packs }));
  const { data: testSetRows } = useLiveQuery((q) => q.from({ testSet: packTestSets }));
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: packAttempts }));

  const attempts = useMemo(
    () =>
      [...(attemptRows ?? [])].sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime()),
    [attemptRows],
  );
  const average =
    attempts.length > 0 ? Math.round(attempts.reduce((sum, item) => sum + item.score, 0) / attempts.length) : null;
  const best = attempts.length > 0 ? Math.max(...attempts.map((item) => item.score)) : null;
  const byPack = new Map<string, { attempts: number; average: number; last: string }>();
  for (const attempt of attempts) {
    const current = byPack.get(attempt.packId);
    const nextAttempts = (current?.attempts ?? 0) + 1;
    byPack.set(attempt.packId, {
      attempts: nextAttempts,
      average: Math.round(((current?.average ?? 0) * (nextAttempts - 1) + attempt.score) / nextAttempts),
      last: current?.last ?? attempt.completedAt,
    });
  }

  return (
    <div className='space-y-6'>
      <PageHeader description={t('subtitle')} title={t('title')} />

      <StatGrid
        items={[
          {
            hint: t('packsHint'),
            icon: BookOpenCheck,
            label: t('packs'),
            value: `${(packRows ?? []).length}`,
          },
          {
            hint: t('attemptsHint'),
            icon: ChartNoAxesColumn,
            label: tCommon('attempts'),
            value: `${attempts.length}`,
          },
          {
            hint: t('averageHint'),
            icon: Gauge,
            label: t('average'),
            value: average === null ? '—' : `${average}%`,
          },
          {
            hint: t('bestHint'),
            icon: Target,
            label: t('best'),
            value: best === null ? '—' : `${best}%`,
          },
          {
            hint: t('testSetsHint'),
            icon: Layers,
            label: t('testSets'),
            value: `${(testSetRows ?? []).length}`,
          },
        ]}
      />

      <div className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]'>
        <Card>
          <CardHeader>
            <CardTitle>{t('packs')}</CardTitle>
            <CardDescription>{t('packsListHint')}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            {(packRows ?? []).length === 0 ? (
              <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
                {t('noPacks')}
              </p>
            ) : (
              (packRows ?? []).map((pack) => {
                const stats = byPack.get(pack.id);
                return (
                  <div
                    className='flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between'
                    key={pack.id}
                  >
                    <div className='min-w-0'>
                      <p className='truncate font-medium'>{localizedText(pack.title, i18n.language)}</p>
                      <p className='mt-1 text-xs text-muted-foreground'>
                        {t('packAttempts', { count: stats?.attempts ?? 0 })}
                        {stats && <> · {t('packAverage', { value: stats.average })}</>}
                      </p>
                    </div>
                    <Button asChild size='sm' variant='outline'>
                      <Link params={{ packId: pack.id }} to='/library/$packId'>
                        {t('openPack')}
                      </Link>
                    </Button>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('recent')}</CardTitle>
            <CardDescription>{t('recentHint')}</CardDescription>
          </CardHeader>
          <CardContent>
            {attempts.length === 0 ? (
              <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
                {tCommon('noData')}
              </p>
            ) : (
              <div className='divide-y'>
                {attempts.slice(0, 10).map((attempt) => {
                  const pack = (packRows ?? []).find((item) => item.id === attempt.packId);
                  return (
                    <Link
                      className='flex items-center justify-between gap-3 py-3 text-sm transition-colors first:pt-0 last:pb-0 hover:text-primary'
                      key={attempt.id}
                      params={{ packId: attempt.packId }}
                      to='/library/$packId'
                    >
                      <span className='min-w-0'>
                        <span className='block truncate font-medium'>
                          {localizedText(attempt.testSetTitle, i18n.language)}
                        </span>
                        <span className='mt-0.5 block text-xs text-muted-foreground'>
                          {pack ? localizedText(pack.title, i18n.language) : attempt.packId}
                          {' · '}
                          {formatDate(attempt.completedAt, i18n.language, { dateStyle: 'medium' })}
                        </span>
                      </span>
                      <Badge variant='secondary'>{attempt.score}%</Badge>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
