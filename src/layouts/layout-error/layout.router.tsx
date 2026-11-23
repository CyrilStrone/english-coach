import { Button } from '@local/components/ui/button';
import { logger } from '@local/core/logger';

import { CatchBoundary, useRouter } from '@tanstack/react-router';
import type * as React from 'react';
import { useTranslation } from 'react-i18next';

import type { ILayoutErrorRouter } from './layout.types';

export function LayoutErrorRouter(): React.ReactElement<ILayoutErrorRouter> {
  const router = useRouter();
  const { t } = useTranslation('translation', { keyPrefix: 'boundary' });

  return (
    <CatchBoundary getResetKey={() => 'reset'} onCatch={(error) => logger.error(error)}>
      <main className='flex min-h-screen items-center justify-center bg-background p-6'>
        <div className='w-full max-w-lg rounded-2xl border bg-card p-8 text-center shadow-sm'>
          <div className='mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-xl font-bold text-destructive'>
            !
          </div>
          <h1 className='text-xl font-semibold'>{t('title')}</h1>
          <p className='mt-2 text-sm text-muted-foreground'>{t('text')}</p>
          <Button className='mt-6' onClick={() => router.invalidate()}>
            {t('reload')}
          </Button>
        </div>
      </main>
    </CatchBoundary>
  );
}
