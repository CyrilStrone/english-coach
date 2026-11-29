import { useSync } from '@local/features/sync/sync.provider';
import { cn } from '@local/lib/utils';

import { GraduationCap, LoaderCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function AppBrand({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation('translation', { keyPrefix: 'app' });
  const { syncing } = useSync();

  return (
    <span aria-busy={syncing} className={cn('flex min-w-0 items-center', compact ? 'gap-2' : 'gap-3')}>
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm',
          compact ? 'size-8 rounded-lg' : 'size-10',
        )}
      >
        {syncing ? (
          <LoaderCircle aria-hidden className={cn('animate-spin', compact ? 'size-4' : 'size-5')} />
        ) : (
          <GraduationCap aria-hidden className={cn(compact ? 'size-4' : 'size-5')} />
        )}
      </span>
      <span className={cn('min-w-0', !compact && 'min-h-9')}>
        <span
          aria-live='polite'
          className={cn(
            'block truncate font-semibold tracking-tight',
            compact ? 'hidden text-sm min-[360px]:block' : 'text-sm',
          )}
        >
          {syncing ? t('loading') : t('name')}
        </span>
        {!syncing && !compact && <span className='block text-xs text-muted-foreground'>{t('tagline')}</span>}
      </span>
    </span>
  );
}
