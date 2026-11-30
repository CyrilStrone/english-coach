import { PageHeader } from '@local/components/page-header';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Input } from '@local/components/ui/input';
import { groupTitle, selectCurrentAttempts } from '@local/features/packs/packs.selectors';
import { useStorage } from '@local/features/storage/storage.provider';
import { useSubject } from '@local/features/subjects/subject.provider';
import { formatDate, localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link } from '@tanstack/react-router';
import { BookOpen, ChevronRight, LibraryBig, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

const MODES = ['test', 'cards', 'theory-review'] as const;

export function PageCatalog() {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'catalog' });
  const { activePack } = useSubject();
  const { packAttempts, packTestSets } = useStorage();
  const { data: testSetRows } = useLiveQuery((q) => q.from({ testSet: packTestSets }));
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: packAttempts }));
  const [query, setQuery] = useState('');

  const groups = useMemo(() => [...(activePack?.config.groups ?? [])].sort((a, b) => a.order - b.order), [activePack]);
  const entries = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return [...(activePack?.config.catalog ?? [])]
      .filter((entry) => {
        if (!normalized) return true;
        return (
          localizedText(entry.title, i18n.language).toLowerCase().includes(normalized) ||
          localizedText(entry.description, i18n.language).toLowerCase().includes(normalized) ||
          entry.id.toLowerCase().includes(normalized)
        );
      })
      .sort((a, b) => {
        const group = groups.findIndex((item) => item.id === a.group) - groups.findIndex((item) => item.id === b.group);
        return group || a.order - b.order || a.title['en-US'].localeCompare(b.title['en-US'], 'en');
      });
  }, [activePack, groups, i18n.language, query]);

  if (!activePack) {
    return null;
  }

  const visibleGroups = groups.filter((group) => entries.some((entry) => entry.group === group.id));

  return (
    <div className='space-y-6'>
      <PageHeader
        description={localizedText(activePack.description, i18n.language)}
        eyebrow={t('subject')}
        title={t('title')}
      />

      <div className='relative'>
        <Search className='pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground' />
        <Input
          aria-label={t('search')}
          className='pl-9'
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('search')}
          value={query}
        />
      </div>

      {visibleGroups.length === 0 ? (
        <Card>
          <CardContent className='py-12 text-center text-sm text-muted-foreground'>{t('empty')}</CardContent>
        </Card>
      ) : (
        <div className='space-y-8'>
          {visibleGroups.map((group) => {
            const groupEntries = entries.filter((entry) => entry.group === group.id);

            return (
              <section className='space-y-3' key={group.id}>
                <div className='flex items-center gap-3'>
                  <LibraryBig className='size-4 text-primary' />
                  <h2 className='text-xl font-semibold tracking-tight'>{groupTitle(group, i18n.language)}</h2>
                  <Badge variant='outline'>{groupEntries.length}</Badge>
                </div>

                <div className='grid gap-4 sm:grid-cols-2'>
                  {groupEntries.map((entry) => {
                    const sets = (testSetRows ?? []).filter(
                      (set) => set.packId === activePack.id && set.entryId === entry.id,
                    );
                    const attempts = selectCurrentAttempts(
                      attemptRows ?? [],
                      testSetRows ?? [],
                      activePack.id,
                      entry.id,
                    ).sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
                    const last = attempts[0];
                    const counts = MODES.map((mode) => ({
                      count: sets.filter((set) => set.data.mode === mode).length,
                      mode,
                    })).filter((item) => item.count > 0);

                    return (
                      <Card className='flex flex-col gap-3 p-5' key={entry.id}>
                        <CardHeader>
                          <CardTitle className='text-lg'>{localizedText(entry.title, i18n.language)}</CardTitle>
                          <CardDescription className='line-clamp-2 leading-6'>
                            {localizedText(entry.description, i18n.language)}
                          </CardDescription>
                        </CardHeader>

                        <CardContent className='mt-auto space-y-3'>
                          <div className='flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground'>
                            {counts.length === 0 ? (
                              <span>{t('noSets')}</span>
                            ) : (
                              counts.map(({ count, mode }) => (
                                <span key={mode}>
                                  {t(`modes.${mode}`)} {count}
                                </span>
                              ))
                            )}
                          </div>
                          {last && (
                            <p className='text-xs font-medium text-foreground'>
                              {t('last', {
                                value: last.score,
                                date: formatDate(last.completedAt, i18n.language, { dateStyle: 'medium' }),
                              })}
                            </p>
                          )}

                          <div className='grid grid-cols-2 gap-2'>
                            <Button asChild size='sm'>
                              <Link params={{ entryId: entry.id }} to='/catalog/$entryId'>
                                {t('open')}
                                <ChevronRight />
                              </Link>
                            </Button>
                            <Button asChild size='sm' variant='outline'>
                              <Link params={{ entryId: entry.id }} to='/theory/$entryId'>
                                <BookOpen />
                                {t('theory')}
                              </Link>
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
