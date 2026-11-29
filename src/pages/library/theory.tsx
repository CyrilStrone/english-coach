import { PageHeader } from '@local/components/page-header';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@local/components/ui/card';
import { useStorage } from '@local/features/storage/storage.provider';
import { TheoryMarkdown } from '@local/features/theory/theory-markdown';
import { localizedText } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useParams } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function PagePackTheory() {
  const { packId, sectionId } = useParams({ strict: false }) as { packId?: string; sectionId?: string };
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'pack' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { packs } = useStorage();
  const { data: packRows } = useLiveQuery((q) => q.from({ pack: packs }));

  const pack = (packRows ?? []).find((row) => row.id === packId);
  const section = pack?.config.sections.find((item) => item.id === sectionId);
  const markdown =
    pack && section
      ? (pack.theory[`${section.id}:${i18n.language}`] ??
        pack.theory[`${section.id}:en-US`] ??
        pack.theory[`${section.id}:ru-RU`] ??
        '')
      : '';

  if (!pack || !section) {
    return (
      <Card className='mx-auto max-w-lg'>
        <CardHeader>
          <CardTitle>{t('notFound')}</CardTitle>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link to='/library'>{tCommon('back')}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className='space-y-6'>
      <Button asChild className='-ml-2' size='sm' variant='ghost'>
        <Link params={{ packId: pack.id }} to='/library/$packId'>
          <ArrowLeft />
          {t('back')}
        </Link>
      </Button>

      <PageHeader
        actions={
          <Button asChild>
            <Link params={{ packId: pack.id }} to='/library/$packId'>
              <ArrowRight />
              {t('toTests')}
            </Link>
          </Button>
        }
        description={localizedText(section.description, i18n.language)}
        eyebrow={localizedText(pack.title, i18n.language)}
        title={localizedText(section.title, i18n.language)}
      />

      <Card className='p-0'>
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
    </div>
  );
}
