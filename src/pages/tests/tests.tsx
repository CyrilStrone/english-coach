import { PageHeader } from '@local/components/page-header';
import { Button } from '@local/components/ui/button';
import { Card, CardContent } from '@local/components/ui/card';
import { Tabs, TabsContent } from '@local/components/ui/tabs';
import { isApiKeyRequired } from '@local/features/settings/settings.utils';
import { readApiKey } from '@local/features/storage/api-key';
import { useStorage } from '@local/features/storage/storage.provider';
import { TestFormatPicker } from '@local/features/tests/format-picker';
import type { TestType } from '@local/features/tests/test-types';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { CircleAlert } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CardsSetup } from './cards-setup';
import { PracticeSetup } from './practice-setup';
import { TheorySetup } from './theory-setup';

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
      <PageHeader description={sectionRunning ? undefined : t('subtitle')} title={t('title')} />

      <Tabs className='gap-6' onValueChange={(value) => handleTypeChange(value as TestType)} value={type}>
        {!sectionRunning && <TestFormatPicker />}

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
