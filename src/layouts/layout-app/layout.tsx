import { SelectLanguage } from '@local/components/select-language';
import { ThemeToggle } from '@local/components/theme-toggle';
import { Badge } from '@local/components/ui/badge';
import { usePWA } from '@local/contexts/context-pwa';
import { useOnlineStatus } from '@local/core/hooks/use-online-status';
import { cn } from '@local/lib/utils';

import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { BookOpen, BookOpenCheck, ChartNoAxesColumn, GraduationCap, Settings, WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

const NAV_ITEMS = [
  {
    to: '/tests',
    key: 'tests',
    icon: BookOpenCheck,
  },
  {
    to: '/theory',
    key: 'theory',
    icon: BookOpen,
  },
  {
    to: '/progress',
    key: 'progress',
    icon: ChartNoAxesColumn,
  },
  {
    to: '/settings',
    key: 'settings',
    icon: Settings,
  },
] as const;

export function LayoutApp() {
  const { t } = useTranslation('translation');
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const online = useOnlineStatus();
  const pwa = usePWA(['isUpdateAvailable', 'updateApp']);

  useEffect(() => {
    if (!pwa.isUpdateAvailable) return;

    toast(t('pwa.updateTitle'), {
      id: 'pwa-update',
      description: t('pwa.updateText'),
      duration: Number.POSITIVE_INFINITY,
      action: {
        label: t('pwa.updateAction'),
        onClick: pwa.updateApp,
      },
    });
  }, [pwa.isUpdateAvailable, pwa.updateApp, t]);

  return (
    <div className='min-h-screen bg-background text-foreground'>
      <aside className='fixed inset-y-0 left-0 z-30 hidden w-[var(--app-sidebar-width)] flex-col border-r bg-card/70 p-5 backdrop-blur lg:flex'>
        <Link className='flex items-center gap-3 rounded-xl px-2 py-2' to='/tests'>
          <span className='flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm'>
            <GraduationCap className='size-5' />
          </span>
          <span>
            <span className='block text-sm font-semibold tracking-tight'>{t('app.name')}</span>
            <span className='block text-xs text-muted-foreground'>{t('app.tagline')}</span>
          </span>
        </Link>

        <nav aria-label='Main navigation' className='mt-8 flex flex-col gap-1'>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.to);
            return (
              <Link
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                )}
                key={item.to}
                to={item.to}
              >
                <Icon className='size-4' />
                {t(`nav.${item.key}`)}
              </Link>
            );
          })}
        </nav>

        <div className='mt-auto space-y-3'>
          <div className='rounded-xl border bg-background/60 p-3'>
            <div className='flex items-center justify-between gap-2'>
              <Badge variant='outline'>Local-first</Badge>
              <ThemeToggle compact />
            </div>
            <p className='mt-2 text-[11px] leading-4 text-muted-foreground'>{t('app.localOnly')}</p>
          </div>
          <SelectLanguage />
        </div>
      </aside>

      <div className='overflow-x-clip lg:pl-[var(--app-sidebar-width)]'>
        <header className='sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-background/85 px-4 backdrop-blur lg:hidden'>
          <Link className='flex min-w-0 items-center gap-2' to='/tests'>
            <span className='flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground'>
              <GraduationCap className='size-4' />
            </span>
            <span className='hidden truncate text-sm font-semibold min-[360px]:block'>{t('app.name')}</span>
          </Link>
          <div className='flex items-center gap-1'>
            <SelectLanguage compact />
            <ThemeToggle compact />
          </div>
        </header>

        {!online && (
          <div className='border-b bg-warning/10 px-4 py-2 text-warning'>
            <div className='mx-auto flex max-w-5xl items-center gap-2 text-xs'>
              <WifiOff className='size-4 shrink-0' />
              <span>
                <strong>{t('offline.title')}.</strong> {t('offline.text')}
              </span>
            </div>
          </div>
        )}

        <main className='mx-auto w-full min-w-0 max-w-6xl px-4 pt-6 pb-28 sm:px-6 lg:px-8 lg:pt-10 lg:pb-14'>
          <Outlet />
        </main>
      </div>

      <nav
        aria-label='Mobile navigation'
        className='fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden'
      >
        <div className='mx-auto flex max-w-md items-stretch justify-around'>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.to);
            return (
              <Link
                className={cn(
                  'flex min-w-16 flex-col items-center gap-1 px-2 py-2.5 text-[11px] font-medium transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground',
                )}
                key={item.to}
                to={item.to}
              >
                <Icon className={cn('size-5', active && 'stroke-[2.4]')} />
                {t(`nav.${item.key}`)}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
