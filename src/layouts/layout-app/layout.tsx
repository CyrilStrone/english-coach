import { AppBrand } from '@local/components/app-brand';
import { SelectLanguage } from '@local/components/select-language';
import { ThemeToggle } from '@local/components/theme-toggle';
import { Badge } from '@local/components/ui/badge';
import { usePWA } from '@local/contexts/context-pwa';
import { useOnlineStatus } from '@local/core/hooks/use-online-status';
import { useSubject } from '@local/features/subjects/subject.provider';
import { cn } from '@local/lib/utils';

import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router';
import { ArrowLeftRight, Boxes, ChartNoAxesColumn, LibraryBig, PenLine, Settings, WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

const SUBJECT_NAV = [
  { to: '/progress', key: 'progress', icon: ChartNoAxesColumn },
  { to: '/catalog', key: 'catalog', icon: Boxes },
  { to: '/practice', key: 'practice', icon: PenLine },
  { to: '/settings', key: 'settings', icon: Settings },
] as const;

const EMPTY_NAV = [
  { to: '/subjects', key: 'subjects', icon: LibraryBig },
  { to: '/settings', key: 'settings', icon: Settings },
] as const;

export function LayoutApp() {
  const { t } = useTranslation('translation');
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const online = useOnlineStatus();
  const pwa = usePWA(['isUpdateAvailable', 'updateApp']);
  const { activePack, clearSubject, ready } = useSubject();
  const navigate = useNavigate();
  const subjectActive = Boolean(activePack);
  const practiceEnabled = Boolean(activePack?.config.practice?.kinds.length);
  const subjectNav = practiceEnabled ? SUBJECT_NAV : SUBJECT_NAV.filter((item) => item.key !== 'practice');
  const navItems = subjectActive ? subjectNav : EMPTY_NAV;
  const mobileItems = subjectActive
    ? [...subjectNav, { to: '/subjects', key: 'changeSubject', icon: ArrowLeftRight } as const]
    : EMPTY_NAV;

  useEffect(() => {
    if (!ready || activePack) return;
    if (pathname === '/subjects' || pathname === '/settings' || pathname === '/task-types') return;
    void navigate({ replace: true, to: '/subjects' });
  }, [activePack, navigate, pathname, ready]);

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
        <Link className='flex items-center rounded-xl px-2 py-2' to={subjectActive ? '/catalog' : '/subjects'}>
          <AppBrand />
        </Link>

        <nav aria-label='Main navigation' className='mt-8 flex flex-col gap-1'>
          {navItems.map((item) => {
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
          {subjectActive && (
            <Link
              className='flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
              onClick={clearSubject}
              to='/subjects'
            >
              <ArrowLeftRight className='size-4' />
              {t('nav.changeSubject')}
            </Link>
          )}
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
          <Link className='flex min-w-0 items-center gap-2' to={subjectActive ? '/catalog' : '/subjects'}>
            <AppBrand compact />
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
        className='fixed inset-x-0 bottom-0 z-30 px-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] lg:hidden'
      >
        <div className='relative mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-stretch gap-1 rounded-full border border-border/60 bg-card/75 p-1.5 shadow-[0_8px_30px_rgb(0_0_0/0.14)] backdrop-blur-2xl'>
          <span
            aria-hidden='true'
            className='pointer-events-none absolute inset-0 rounded-full bg-gradient-to-b from-white/25 to-transparent dark:from-white/10'
          />
          {mobileItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.to);
            return (
              <Link
                aria-current={active ? 'page' : undefined}
                aria-label={t(`nav.${item.key}`)}
                className={cn(
                  'relative flex min-w-14 items-center justify-center rounded-full px-2 py-2.5 transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
                key={item.to}
                onClick={item.key === 'changeSubject' ? clearSubject : undefined}
                to={item.to}
              >
                {active && (
                  <span
                    aria-hidden='true'
                    className='absolute inset-0 rounded-full bg-primary/10 ring-1 ring-primary/15'
                  />
                )}
                <Icon className={cn('relative size-6', active && 'stroke-[2.4]')} />
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
