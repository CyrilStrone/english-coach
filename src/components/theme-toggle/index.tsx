import { buttonVariants } from '@local/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@local/components/ui/popover';
import type { Theme } from '@local/contexts/context-theme';
import { useTheme } from '@local/contexts/context-theme';
import { cn } from '@local/lib/utils';

import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ThemeAnimationType, useModeAnimation } from 'react-theme-switch-animation';

const THEME_OPTIONS: Array<{ value: Theme; icon: typeof Sun; label: 'light' | 'dark' | 'system' }> = [
  { value: 'light', icon: Sun, label: 'light' },
  { value: 'dark', icon: Moon, label: 'dark' },
  { value: 'system', icon: Monitor, label: 'system' },
];

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation('translation', { keyPrefix: 'theme' });
  const { theme, resolvedTheme, systemTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);

  const { ref, toggleSwitchTheme } = useModeAnimation({
    animationType: ThemeAnimationType.POLYGON_GRADIENT,
    duration: 900,
    isDarkMode: resolvedTheme === 'dark',
    onDarkModeChange: (dark) => setTheme(dark ? 'dark' : 'light'),
  });

  const CurrentIcon = theme === 'system' ? Monitor : theme === 'dark' ? Moon : Sun;

  const selectTheme = async (next: Theme) => {
    setOpen(false);

    if (next === 'system') {
      if ((systemTheme === 'dark') !== (resolvedTheme === 'dark')) {
        await toggleSwitchTheme();
      }
      setTheme('system');
      return;
    }

    if ((next === 'dark') !== (resolvedTheme === 'dark')) {
      await toggleSwitchTheme();
      return;
    }

    setTheme(next);
  };

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <button
          aria-label={t('toggle')}
          className={buttonVariants({ variant: 'ghost', size: compact ? 'icon-sm' : 'icon' })}
          ref={ref}
          type='button'
        >
          <CurrentIcon />
        </button>
      </PopoverTrigger>
      <PopoverContent align='end' className='w-48 p-1'>
        <p className='px-2 py-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase'>{t('title')}</p>
        <div className='space-y-0.5'>
          {THEME_OPTIONS.map((option) => {
            const Icon = option.icon;
            const active = theme === option.value;

            return (
              <button
                aria-pressed={active}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground',
                  active && 'bg-accent/70 text-accent-foreground',
                )}
                key={option.value}
                onClick={() => void selectTheme(option.value)}
                type='button'
              >
                <Icon className='size-4 text-muted-foreground' />
                <span className='flex-1'>{t(option.label)}</span>
                {active && <Check className='size-4 text-primary' />}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
