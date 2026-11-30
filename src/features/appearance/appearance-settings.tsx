import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { useTheme } from '@local/contexts/context-theme';
import { cn } from '@local/lib/utils';

import { Check, Palette } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { PRIMARY_PRESETS } from './appearance.presets';

export function AppearanceSettings() {
  const { t } = useTranslation('translation', { keyPrefix: 'appearance' });
  const { primary, setPrimary } = useTheme();

  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          <Palette className='size-4 text-primary' />
          {t('primary')}
        </CardTitle>
        <CardDescription>{t('primaryHint')}</CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        <div className='grid gap-3 sm:grid-cols-2 lg:grid-cols-3'>
          {PRIMARY_PRESETS.map((preset) => {
            const selected = primary === preset.id;
            return (
              <button
                aria-pressed={selected}
                className={cn(
                  'flex items-center gap-3 rounded-xl border bg-card p-3 text-left transition-colors',
                  selected ? 'border-primary bg-accent/40' : 'hover:border-primary/40 hover:bg-accent/20',
                )}
                key={preset.id}
                onClick={() => setPrimary(preset.id)}
                type='button'
              >
                <span
                  aria-hidden='true'
                  className='size-9 shrink-0 rounded-full border shadow-xs'
                  style={{
                    background: `linear-gradient(135deg, ${preset.swatch} 50%, ${preset.swatchDark} 50%)`,
                  }}
                />
                <span className='min-w-0 flex-1 text-sm font-medium'>{t(`colors.${preset.id}`)}</span>
                {selected && <Check className='size-4 shrink-0 text-primary' />}
              </button>
            );
          })}
        </div>
        <p className='text-xs leading-5 text-muted-foreground'>{t('swatchHint')}</p>
      </CardContent>
    </Card>
  );
}
