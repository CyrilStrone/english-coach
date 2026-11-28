import { PageHeader } from '@local/components/page-header';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@local/components/ui/card';
import { extractTheoryHeadings, getTopicTheory } from '@local/features/theory/theory.registry';
import { estimateReadingMinutes } from '@local/features/theory/theory.utils';
import { TheoryMarkdown } from '@local/features/theory/theory-markdown';
import { getTopic } from '@local/features/topics/topics.registry';
import { cn, localizedText } from '@local/lib/utils';

import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, BookOpen, Clock3, Sparkles } from 'lucide-react';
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
            <div className='flex flex-wrap items-center gap-2'>
              <Badge variant='outline'>{topic.level}</Badge>
              <Badge variant='secondary'>
                <Clock3 className='size-3' />
                {t('readTime', { count: minutes })}
              </Badge>
              <Button asChild>
                <Link search={{ topic: topic.id }} to='/practice'>
                  <Sparkles />
                  {t('practiceCta')}
                </Link>
              </Button>
            </div>
          }
          description={localizedText(topic.description, i18n.language)}
          eyebrow={t('title')}
          title={localizedText(topic.title, i18n.language)}
        />
      </div>

      <details className='rounded-xl border bg-card p-4 lg:hidden'>
        <summary className='cursor-pointer text-sm font-medium'>{t('toc')}</summary>
        <div className='mt-3 max-h-64 overflow-y-auto'>{toc}</div>
      </details>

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
                <Link search={{ topic: topic.id }} to='/practice'>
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
