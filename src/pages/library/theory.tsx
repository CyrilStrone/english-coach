import { PageHeader } from '@local/components/page-header';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@local/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@local/components/ui/collapsible';
import { useSubject } from '@local/features/subjects/subject.provider';
import { TheoryMarkdown } from '@local/features/theory/theory-markdown';
import {
  extractTheoryHeadings,
  stripPracticeSections,
  stripReviewMarkers,
} from '@local/features/theory/theory-sections';
import { cn, localizedText } from '@local/lib/utils';

import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

export function PageTheoryEntry() {
  const { entryId } = useParams({ strict: false }) as { entryId?: string };
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'theory' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { activePack } = useSubject();

  const entry = activePack?.config.catalog.find((item) => item.id === entryId);
  const rawMarkdown =
    activePack && entry
      ? (activePack.theory[`${entry.id}:${i18n.language}`] ??
        activePack.theory[`${entry.id}:en-US`] ??
        activePack.theory[`${entry.id}:ru-RU`] ??
        '')
      : '';
  const markdown = useMemo(() => stripReviewMarkers(stripPracticeSections(rawMarkdown)), [rawMarkdown]);
  const headings = useMemo(() => extractTheoryHeadings(markdown), [markdown]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tocOpen, setTocOpen] = useState(false);

  useEffect(() => {
    if (headings.length === 0) return;

    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => element !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        }
      },
      { rootMargin: '-20% 0px -70% 0px', threshold: [0, 1] },
    );

    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [headings]);

  if (!activePack || !entry) {
    return (
      <Card className='mx-auto max-w-lg'>
        <CardHeader>
          <CardTitle>{t('notFound')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to='/theory'>{tCommon('back')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const toc = (
    <nav className='space-y-1'>
      {headings.map((heading) => (
        <a
          className={cn(
            'block rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent hover:text-accent-foreground',
            heading.level === 3 && 'pl-5 text-[13px]',
            activeId === heading.id ? 'bg-accent font-medium text-accent-foreground' : 'text-muted-foreground',
          )}
          href={`#${heading.id}`}
          key={heading.id}
          onClick={() => setTocOpen(false)}
        >
          {heading.text}
        </a>
      ))}
    </nav>
  );

  return (
    <div className='space-y-6'>
      <Button asChild className='-ml-2' size='sm' variant='ghost'>
        <Link to='/theory'>
          <ArrowLeft />
          {t('back')}
        </Link>
      </Button>

      <PageHeader
        actions={
          <Button asChild>
            <Link params={{ entryId: entry.id }} to='/catalog/$entryId'>
              {t('toCatalog')}
              <ArrowRight />
            </Link>
          </Button>
        }
        description={localizedText(entry.description, i18n.language)}
        eyebrow={localizedText(activePack.title, i18n.language)}
        title={localizedText(entry.title, i18n.language)}
      />

      {headings.length > 0 && (
        <Collapsible className='rounded-xl border bg-card lg:hidden' onOpenChange={setTocOpen} open={tocOpen}>
          <CollapsibleTrigger asChild>
            <Button
              className={cn('w-full justify-between rounded-xl px-4', tocOpen && 'rounded-b-none')}
              type='button'
              variant='ghost'
            >
              {t('toc')}
              <ChevronDown className={cn('transition-transform', tocOpen && 'rotate-180')} />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className='max-h-64 overflow-y-auto border-t px-4 py-3'>{toc}</div>
          </CollapsibleContent>
        </Collapsible>
      )}

      <div className='grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_230px]'>
        <Card className='min-w-0 p-0'>
          <CardContent className='p-5 sm:p-8'>
            {markdown ? (
              <TheoryMarkdown markdown={markdown} />
            ) : (
              <div className='flex flex-col items-center gap-3 py-16 text-center text-muted-foreground'>
                <BookOpen className='size-6' />
                <p className='text-sm'>{t('noTheory')}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {headings.length > 0 && (
          <aside className='hidden lg:block'>
            <Card className='sticky top-8 gap-0 p-4'>
              <CardHeader className='mb-3 p-0'>
                <CardTitle className='flex items-center gap-2 text-sm'>
                  <BookOpen className='size-4 text-primary' />
                  {t('toc')}
                </CardTitle>
              </CardHeader>
              <CardContent className='max-h-[calc(100vh-12rem)] overflow-y-auto p-0'>{toc}</CardContent>
            </Card>
          </aside>
        )}
      </div>
    </div>
  );
}
