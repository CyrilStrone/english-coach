import { PageHeader } from '@local/components/page-header';
import { Badge } from '@local/components/ui/badge';
import { Card, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { groupTitle } from '@local/features/packs/packs.selectors';
import { useSubject } from '@local/features/subjects/subject.provider';
import { localizedText } from '@local/lib/utils';

import { Link } from '@tanstack/react-router';
import { BookOpen, ChevronRight } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

export function PageTheoryList() {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'theory' });
  const { activePack } = useSubject();

  const groups = useMemo(() => {
    if (!activePack) return [];
    const order = [...activePack.config.groups].sort((a, b) => a.order - b.order);

    return order
      .map((group) => ({
        ...group,
        entries: activePack.config.catalog
          .filter((entry) => entry.group === group.id)
          .sort((a, b) => a.order - b.order || a.title['en-US'].localeCompare(b.title['en-US'], 'en')),
      }))
      .filter((group) => group.entries.length > 0);
  }, [activePack]);

  if (!activePack) return null;

  return (
    <div className='space-y-6'>
      <PageHeader
        description={localizedText(activePack.description, i18n.language)}
        eyebrow={t('subject')}
        title={t('title')}
      />

      {groups.map((group) => (
        <section className='space-y-3' key={group.id}>
          <div className='flex items-center gap-3'>
            <BookOpen className='size-4 text-primary' />
            <h2 className='text-xl font-semibold tracking-tight'>{groupTitle(group, i18n.language)}</h2>
            <Badge variant='outline'>{group.entries.length}</Badge>
          </div>

          <div className='grid gap-4 sm:grid-cols-2 md:grid-cols-3'>
            {group.entries.map((entry) => (
              <Link
                className='group rounded-2xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'
                key={entry.id}
                params={{ entryId: entry.id }}
                to='/theory/$entryId'
              >
                <Card className='h-full gap-3 p-5 transition-colors group-hover:border-primary/40 group-hover:bg-accent/20'>
                  <CardHeader>
                    <CardTitle className='flex items-start justify-between gap-2 text-lg'>
                      <span className='min-w-0'>{localizedText(entry.title, i18n.language)}</span>
                      <ChevronRight className='mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary' />
                    </CardTitle>
                    <CardDescription className='line-clamp-3 leading-6'>
                      {localizedText(entry.description, i18n.language)}
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
