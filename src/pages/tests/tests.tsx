import { PageHeader } from '@local/components/page-header';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent } from '@local/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@local/components/ui/tabs';
import { isApiKeyRequired } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import type { TestType } from '@local/features/tests/test-types';
import { cn } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { BookOpenCheck, Brain, CircleAlert, Layers, type LucideIcon } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CardsSetup } from './cards-setup';
import { PracticeSetup } from './practice-setup';
import { TheorySetup } from './theory-setup';

const TEST_TYPE_META: { id: TestType; icon: LucideIcon }[] = [
  { id: 'test', icon: BookOpenCheck },
  { id: 'cards', icon: Layers },
  { id: 'theory', icon: Brain },
];

export function PageTests() {
  const { t } = useTranslation('translation', { keyPrefix: 'tests' });
  const { settings } = useStorage();
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings }));
  const search = useSearch({ strict: false }) as { type?: TestType; topic?: string };
  const navigate = useNavigate();
  const [sectionRunning, setSectionRunning] = useState(false);

  const appSettings = settingsRows?.find((row) => row.id === 'app') ?? null;
  const apiKey = readApiKey();
  const providerReady =
    Boolean(appSettings?.baseUrl && appSettings?.model && appSettings.lastVerifiedAt) &&
    (!appSettings || !isApiKeyRequired(appSettings) || Boolean(apiKey));

  const type: TestType = search.type === 'cards' ? 'cards' : search.type === 'theory' ? 'theory' : 'test';
  const showFormatPicker = type === 'test' || !sectionRunning;

  const handleTypeChange = (next: TestType) => {
    if (next === type) return;
    setSectionRunning(false);
    void navigate({ to: '/tests', search: { type: next, topic: search.topic } });
  };

  const handleSectionRunning = useCallback((running: boolean) => {
    setSectionRunning(running);
  }, []);

  return (
    <div className='space-y-6'>
      <PageHeader
        actions={
          <Badge className='h-8 px-3' variant={providerReady ? 'success' : 'warning'}>
            {providerReady ? t('aiConfigured') : t('aiNotConfigured')}
          </Badge>
        }
        description={t('subtitle')}
        title={t('title')}
      />

      <Tabs className='gap-6' onValueChange={(value) => handleTypeChange(value as TestType)} value={type}>
        {showFormatPicker && (
          <section aria-labelledby='test-format' className='space-y-3'>
            <h2 className='text-xs font-medium tracking-wide text-muted-foreground uppercase' id='test-format'>
              {t('format')}
            </h2>
            <TabsList className='grid h-auto w-full grid-cols-2 gap-3 rounded-none bg-transparent p-0 sm:grid-cols-3 sm:gap-4'>
              {TEST_TYPE_META.map(({ id, icon: Icon }) => (
                <TabsTrigger
                  className={cn(
                    'group flex h-auto min-w-0 flex-col items-start justify-start gap-2 rounded-2xl border border-border bg-card p-3 text-left whitespace-normal shadow-none transition-[border-color,background-color,box-shadow] outline-none sm:flex-row sm:items-center sm:gap-3 sm:p-4',
                    'hover:border-primary/30 hover:bg-accent/20',
                    'data-[state=active]:border-primary/50 data-[state=active]:bg-accent/40 data-[state=active]:shadow-sm data-[state=active]:ring-1 data-[state=active]:ring-primary/10',
                    id === 'theory' && 'col-span-2 max-sm:flex-row max-sm:items-center sm:col-span-1',
                  )}
                  key={id}
                  value={id}
                >
                  <span className='flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/50 text-muted-foreground sm:size-10 group-data-[state=active]:border-primary/30 group-data-[state=active]:bg-primary group-data-[state=active]:text-primary-foreground'>
                    <Icon className='size-5' />
                  </span>
                  <span className='min-w-0'>
                    <span className='block text-sm font-semibold'>{t(`types.${id}.label`)}</span>
                    <span className='mt-0.5 block text-xs leading-5 text-muted-foreground'>
                      {t(`types.${id}.hint`)}
                    </span>
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </section>
        )}

        {!providerReady && !sectionRunning && (
          <Card className='border-warning/40 bg-warning/5'>
            <CardContent className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
              <div className='flex items-start gap-3'>
                <CircleAlert className='mt-0.5 size-5 text-warning' />
                <div>
                  <p className='font-medium'>{t('providerMissing.title')}</p>
                  <p className='mt-1 text-sm text-muted-foreground'>{t('providerMissing.text')}</p>
                </div>
              </div>
              <Button asChild variant='outline'>
                <Link to='/settings'>{t('providerMissing.action')}</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        <TabsContent value='test'>
          <PracticeSetup />
        </TabsContent>
        <TabsContent value='cards'>
          <CardsSetup onRunningChange={handleSectionRunning} />
        </TabsContent>
        <TabsContent value='theory'>
          <TheorySetup onRunningChange={handleSectionRunning} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
