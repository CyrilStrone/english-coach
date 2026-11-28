import { PageHeader } from '@local/components/page-header';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@local/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@local/components/ui/collapsible';
import { extractTheoryHeadings, getTopicTheory } from '@local/features/theory/theory.registry';
import { estimateReadingMinutes } from '@local/features/theory/theory.utils';
import { TheoryMarkdown } from '@local/features/theory/theory-markdown';
import { getTopic } from '@local/features/topics/topics.registry';
import { cn, localizedText } from '@local/lib/utils';

import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, BookOpen, Brain, ChevronDown, Clock3, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

export function PageTheoryTopic() {
  const { topicId } = useParams({ strict: false }) as { topicId?: string };
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'theory' });
  const topic = topicId ? getTopic(topicId) : undefined;
  const markdown = useMemo(() => (topic ? getTopicTheory(topic.id, i18n.language) : ''), [i18n.language, topic]);
  const headings = useMemo(() => extractTheoryHeadings(markdown), [markdown]);
  const minutes = useMemo(() => estimateReadingMinutes(markdown), [markdown]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tocOpen, setTocOpen] = useState(false);

  useEffect(() => {
    if (headings.length === 0) return;

    const elements = headings
      .map((heading) => document.getElementById(heading.id))
      .filter((element): element is HTMLElement => element !== null);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      { rootMargin: '-20% 0px -70% 0px', threshold: [0, 1] },
    );

    for (const element of elements) observer.observe(element);
    return () => observer.disconnect();
  }, [headings]);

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

  if (!topic || !markdown) {
    return (
      <Card className='mx-auto max-w-lg'>
        <CardHeader>
          <CardTitle>{t('empty')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to='/theory'>{t('back')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className='space-y-8'>
      <div>
        <Button asChild className='-ml-2 mb-4' size='sm' variant='ghost'>
          <Link to='/theory'>
            <ArrowLeft />
            {t('back')}
          </Link>
        </Button>
        <PageHeader
          actions={
            <div className='flex w-full flex-wrap items-center gap-2 sm:w-auto'>
              <Badge variant='outline'>{topic.level}</Badge>
              <Badge variant='secondary'>
                <Clock3 className='size-3' />
                {t('readTime', { count: minutes })}
              </Badge>
              <Button asChild className='w-full sm:w-auto'>
                <Link search={{ type: 'test', topic: topic.id }} to='/tests'>
                  <Sparkles />
                  {t('practiceCta')}
                </Link>
              </Button>
              <Button asChild className='w-full sm:w-auto' variant='outline'>
                <Link search={{ type: 'theory', topic: topic.id }} to='/tests'>
                  <Brain />
                  {t('reviewCta')}
                </Link>
              </Button>
            </div>
          }
          description={localizedText(topic.description, i18n.language)}
          eyebrow={t('title')}
          title={localizedText(topic.title, i18n.language)}
        />
      </div>

      <Collapsible className='rounded-xl border bg-card lg:hidden' onOpenChange={setTocOpen} open={tocOpen}>
        <CollapsibleTrigger asChild>
          <Button
            className={cn('w-full justify-between rounded-xl px-4', tocOpen && 'rounded-b-none')}
            type='button'
            variant='ghost'
          >
            {t('toc')}
            <ChevronDown className={tocOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className='max-h-64 overflow-y-auto border-t px-4 py-3'>{toc}</div>
        </CollapsibleContent>
      </Collapsible>

      <div className='grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_230px]'>
        <div className='min-w-0 space-y-6'>
          <Card className='p-0'>
            <CardContent className='p-5 sm:p-8'>
              <TheoryMarkdown markdown={markdown} />
            </CardContent>
          </Card>

          <Card className='border-primary/25 bg-accent/30'>
            <CardContent className='flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center'>
              <div>
                <p className='font-medium'>{t('practiceCta')}</p>
                <p className='mt-1 text-sm text-muted-foreground'>{t('practiceHint')}</p>
              </div>
              <Button asChild>
                <Link search={{ type: 'test', topic: topic.id }} to='/tests'>
                  <Sparkles />
                  {t('practiceCta')}
                  <ArrowRight />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>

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
      </div>
    </div>
  );
}
