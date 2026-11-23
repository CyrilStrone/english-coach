import { Button } from '@local/components/ui/button';
import { logger } from '@local/core/logger';

import React, { Component } from 'react';
import { useTranslation } from 'react-i18next';

import type { ILayoutErrorBoundary, ILayoutErrorBoundaryState } from './layout.types';

function ErrorFallback({ error, onReload }: { error: Error | null; onReload: () => void }) {
  const { t } = useTranslation('translation', { keyPrefix: 'boundary' });

  return (
    <main className='flex min-h-screen items-center justify-center bg-background p-6'>
      <div className='w-full max-w-lg rounded-2xl border bg-card p-8 text-center shadow-sm'>
        <div className='mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-xl font-bold text-destructive'>
          !
        </div>
        <h1 className='text-xl font-semibold'>{t('title')}</h1>
        <p className='mt-2 text-sm text-muted-foreground'>{t('text')}</p>
        {error?.message && (
          <pre className='mt-4 max-h-32 overflow-auto rounded-lg bg-muted p-3 text-left text-xs whitespace-pre-wrap text-muted-foreground'>
            {error.message}
          </pre>
        )}
        <Button className='mt-6' onClick={onReload}>
          {t('reload')}
        </Button>
      </div>
    </main>
  );
}

export class LayoutErrorBoundary extends Component<ILayoutErrorBoundary, ILayoutErrorBoundaryState> {
  constructor(props: ILayoutErrorBoundary) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    logger.error('ErrorBoundary caught an error', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <ErrorFallback error={this.state.error} onReload={() => window.location.reload()} />;
    }

    return this.props.children;
  }
}
