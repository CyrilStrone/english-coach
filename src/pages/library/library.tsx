import { PageHeader } from '@local/components/page-header';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@local/components/ui/alert-dialog';
import { Badge } from '@local/components/ui/badge';
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@local/components/ui/collapsible';
import { Input } from '@local/components/ui/input';
import { Label } from '@local/components/ui/label';
import { PackCover } from '@local/features/packs/packs.cover';
import { usePacks } from '@local/features/packs/packs.provider';
import type { InstalledPack, ManifestPack } from '@local/features/packs/packs.schema';
import { useStorage } from '@local/features/storage/storage.provider';
import { useSubject } from '@local/features/subjects/subject.provider';
import { cn, formatDate } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { useNavigate } from '@tanstack/react-router';
import {
  BookOpenCheck,
  ChevronDown,
  Download,
  LibraryBig,
  Link2,
  LoaderCircle,
  type LucideIcon,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

function versionParts(version: string) {
  return version.split('.').map((part) => Number.parseInt(part, 10) || 0);
}

function isNewer(remote: string, local: string) {
  const a = versionParts(remote);
  const b = versionParts(local);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    if ((a[index] ?? 0) !== (b[index] ?? 0)) return (a[index] ?? 0) > (b[index] ?? 0);
  }
  return false;
}

function languageLabel(code: string, locale: string) {
  try {
    const label = new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code;
    return label.charAt(0).toUpperCase() + label.slice(1);
  } catch {
    return code;
  }
}

function SectionHeading({ description, icon: Icon, title }: { description: string; icon: LucideIcon; title: string }) {
  return (
    <div className='flex items-start gap-2.5'>
      <div className='mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary'>
        <Icon className='size-4' />
      </div>
      <div className='min-w-0'>
        <h2 className='text-base font-semibold'>{title}</h2>
        <p className='text-sm text-muted-foreground'>{description}</p>
      </div>
    </div>
  );
}

function PackCard({
  active = false,
  busy,
  installedPack,
  onInstall,
  onRemove,
  onSelect,
  onUpdate,
  pack,
}: {
  active?: boolean;
  busy: boolean;
  installedPack?: InstalledPack;
  onInstall?: () => void;
  onRemove?: () => void;
  onSelect?: () => void;
  onUpdate?: () => void;
  pack: ManifestPack;
}) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'library' });
  const theoryLanguage = installedPack?.theoryLanguage ?? pack.theoryLanguage;

  return (
    <Card
      className={cn(
        'group relative flex flex-col overflow-hidden transition-colors',
        active ? 'border-primary/50' : 'hover:border-primary/30',
      )}
    >
      <PackCover appearance={pack.appearance ?? installedPack?.appearance} packId={pack.id} />

      <CardHeader className='relative pb-2'>
        <div className='flex items-start justify-between gap-3'>
          <div className='min-w-0 space-y-1.5'>
            <CardTitle className='text-lg'>{pack.title}</CardTitle>
            <CardDescription className='line-clamp-3 leading-6'>{pack.description}</CardDescription>
          </div>
          <div className='flex shrink-0 flex-col items-end gap-1.5'>
            <Badge className='bg-card/80' variant='outline'>
              v{pack.version}
            </Badge>
            {(active || installedPack) && (
              <Badge variant={active ? 'default' : 'secondary'}>
                {active ? t('activeState') : t('installedState')}
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className='relative mt-auto space-y-3'>
        <div className='flex flex-wrap gap-1.5'>
          <Badge variant='secondary'>
            {t('theoryLanguageBadge')} · {languageLabel(theoryLanguage, i18n.language)}
          </Badge>
          <Badge variant='secondary'>
            {t('taskLanguageBadge')} · {languageLabel(pack.language, i18n.language)}
          </Badge>
        </div>

        {installedPack && (
          <p className='text-xs leading-5 text-muted-foreground'>
            {t('installedVersion', { version: installedPack.version })}
            {' · '}
            {t('updatedAt', { date: formatDate(installedPack.updatedAt, i18n.language, { dateStyle: 'medium' }) })}
          </p>
        )}

        <div className='flex flex-wrap gap-2'>
          {installedPack ? (
            <>
              <Button disabled={busy} onClick={onSelect} size='sm'>
                <BookOpenCheck />
                {active ? t('open') : t('select')}
              </Button>
              {isNewer(pack.version, installedPack.version) && (
                <Button disabled={busy} onClick={onUpdate} size='sm' variant='outline'>
                  {busy ? <LoaderCircle className='animate-spin' /> : <RefreshCw />}
                  {t('update')}
                </Button>
              )}
              <Button disabled={busy} onClick={onRemove} size='sm' variant='ghost'>
                <Trash2 />
                {t('remove')}
              </Button>
            </>
          ) : (
            <Button disabled={busy} onClick={onInstall} size='sm'>
              {busy ? <LoaderCircle className='animate-spin' /> : <Download />}
              {t('install')}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function PageLibrary() {
  const { t } = useTranslation('translation', { keyPrefix: 'library' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { packs } = useStorage();
  const { data: installedRows } = useLiveQuery((q) => q.from({ pack: packs }));
  const { activeId, clearSubject, selectSubject } = useSubject();
  const { error, install, installingId, loading, manifest, refresh, remove, setSource, sourceUrl } = usePacks();
  const [source, setSourceValue] = useState(sourceUrl);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [sourceOpen, setSourceOpen] = useState(false);
  const navigate = useNavigate();

  // The subject picker is the "no active subject" state: the header and menus
  // must not keep showing the previously selected subject while we are here.
  useEffect(() => {
    clearSubject();
  }, [clearSubject]);

  const installed = new Map((installedRows ?? []).map((row) => [row.id, row]));
  const available = manifest?.packs ?? [];
  const unpacked = available.filter((pack) => !installed.has(pack.id));

  const choose = (packId: string) => {
    selectSubject(packId);
    void navigate({ to: '/catalog' });
  };

  return (
    <div className='space-y-8'>
      <PageHeader description={t('subtitle')} title={t('title')} />

      {error && (
        <div className='rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm break-words text-destructive'>
          {error}
        </div>
      )}

      <section className='space-y-3'>
        <SectionHeading description={t('installedHint')} icon={LibraryBig} title={t('installed')} />
        {(installedRows ?? []).length === 0 ? (
          <p className='rounded-xl border border-dashed bg-muted/20 p-8 text-center text-sm text-muted-foreground'>
            {t('empty')}
          </p>
        ) : (
          <div className='grid gap-4 md:grid-cols-2'>
            {(installedRows ?? []).map((pack) => {
              const remote = available.find((item) => item.id === pack.id);
              return (
                <PackCard
                  active={activeId === pack.id}
                  busy={installingId === pack.id}
                  installedPack={pack}
                  key={pack.id}
                  onRemove={() => setRemoveId(pack.id)}
                  onSelect={() => choose(pack.id)}
                  onUpdate={() => remote && void install(remote)}
                  pack={remote ?? { ...pack, packUrl: '' }}
                />
              );
            })}
          </div>
        )}
      </section>

      <section className='space-y-3'>
        <SectionHeading description={t('availableHint')} icon={Download} title={t('available')} />
        {available.length === 0 ? (
          <p className='rounded-xl border border-dashed bg-muted/20 p-8 text-center text-sm text-muted-foreground'>
            {loading ? t('loading') : t('noPacks')}
          </p>
        ) : unpacked.length === 0 ? (
          <p className='rounded-xl border border-dashed bg-muted/20 p-8 text-center text-sm text-muted-foreground'>
            {t('allInstalled')}
          </p>
        ) : (
          <div className='grid gap-4 md:grid-cols-2'>
            {unpacked.map((pack) => (
              <PackCard
                busy={installingId === pack.id}
                key={pack.id}
                onInstall={() => void install(pack)}
                pack={pack}
              />
            ))}
          </div>
        )}
      </section>

      <Collapsible onOpenChange={setSourceOpen} open={sourceOpen}>
        <Card className='overflow-hidden'>
          <div className='flex flex-wrap items-center justify-between gap-2 px-3 py-2'>
            <CollapsibleTrigger asChild>
              <Button className='-ml-1 justify-start gap-2 px-2 font-medium' type='button' variant='ghost'>
                <Link2 className='text-muted-foreground' />
                {t('source')}
                <ChevronDown className={cn('text-muted-foreground transition-transform', sourceOpen && 'rotate-180')} />
              </Button>
            </CollapsibleTrigger>
            <Button disabled={loading} onClick={() => void refresh()} size='sm' variant='outline'>
              {loading ? <LoaderCircle className='animate-spin' /> : <RefreshCw />}
              {t('refresh')}
            </Button>
          </div>
          <CollapsibleContent>
            <div className='space-y-2 border-t px-3 py-3'>
              <Label htmlFor='content-source'>{t('sourceLabel')}</Label>
              <div className='flex flex-col gap-2 sm:flex-row'>
                <Input id='content-source' onChange={(event) => setSourceValue(event.target.value)} value={source} />
                <Button disabled={loading} onClick={() => void setSource(source)} type='button'>
                  {t('applySource')}
                </Button>
              </div>
              <p className='text-xs leading-5 text-muted-foreground'>{t('sourceHint')}</p>
            </div>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      <AlertDialog onOpenChange={(open) => !open && setRemoveId(null)} open={Boolean(removeId)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('removeTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('removeText')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCommon('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
              onClick={() => {
                if (removeId) void remove(removeId);
                setRemoveId(null);
              }}
            >
              {t('remove')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
