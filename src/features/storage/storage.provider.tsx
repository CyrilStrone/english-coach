import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { type AppStorage, getAppStorage } from './storage.collections';

interface StorageContextValue extends AppStorage {}

const StorageContext = createContext<StorageContextValue | null>(null);

export function ProviderStorage({ children }: PropsWithChildren) {
  const { t } = useTranslation('translation', { keyPrefix: 'storage' });
  const [storage, setStorage] = useState<AppStorage | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void attempt;

    setError(null);
    getAppStorage()
      .then((value) => {
        if (!cancelled) setStorage(value);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason : new Error(String(reason)));
      });

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setStorage(null);
    setAttempt((value) => value + 1);
  }, []);

  if (error) {
    return (
      <main className='flex min-h-screen items-center justify-center p-6'>
        <div className='w-full max-w-lg rounded-2xl border bg-card p-6 shadow-sm'>
          <h1 className='text-lg font-semibold'>{t('errorTitle')}</h1>
          <p className='mt-2 text-sm text-muted-foreground'>{t('errorText')}</p>
          <pre className='mt-4 overflow-auto rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap'>{error.message}</pre>
          <button
            className='mt-5 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground'
            onClick={retry}
            type='button'
          >
            {t('retry')}
          </button>
        </div>
      </main>
    );
  }

  if (!storage) {
    return (
      <main className='flex min-h-screen items-center justify-center p-6'>
        <div className='flex flex-col items-center gap-3 text-center'>
          <div className='size-10 animate-spin rounded-full border-2 border-muted border-t-primary' />
          <p className='text-sm text-muted-foreground'>{t('loading')}</p>
        </div>
      </main>
    );
  }

  return <StorageContext.Provider value={storage}>{children}</StorageContext.Provider>;
}

export function useStorage() {
  const context = useContext(StorageContext);
  if (!context) throw new Error('useStorage must be used within ProviderStorage');
  return context;
}
