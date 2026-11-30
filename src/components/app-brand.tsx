import { BrandLogo } from '@local/components/brand-logo';
import { useSync } from '@local/features/sync/sync.provider';
import { cn } from '@local/lib/utils';

import { LoaderCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function AppBrand({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation('translation', { keyPrefix: 'app' });
  const { syncing } = useSync();

  return (
    <span aria-busy={syncing} className={cn('flex min-w-0 items-center', compact ? 'gap-2' : 'gap-3')}>
      <span className={cn('flex shrink-0 items-center justify-center', compact ? 'size-8 rounded-lg' : 'size-10')}>
        {syncing ? (
          <LoaderCircle aria-hidden className={cn('animate-spin text-primary', compact ? 'size-4' : 'size-5')} />
        ) : (
          <BrandLogo className={compact ? 'size-7' : 'size-9'} />
        )}
      </span>
      <span className={cn('min-w-0', !compact && 'min-h-9')}>
        <span
          className={cn(
            'block truncate font-semibold tracking-tight',
            compact ? 'hidden text-sm min-[360px]:block' : 'text-sm',
          )}
        >
          {t('name')}
        </span>
        {!compact && <span className='block text-xs text-muted-foreground'>{t('tagline')}</span>}
      </span>
    </span>
  );
}
