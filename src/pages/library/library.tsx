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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@local/components/ui/select';
import { usePacks } from '@local/features/packs/packs.provider';
import type { InstalledPack, ManifestPack } from '@local/features/packs/packs.schema';
import { useStorage } from '@local/features/storage/storage.provider';
import { useSubject } from '@local/features/subjects/subject.provider';
import { cn, formatDate } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { useNavigate } from '@tanstack/react-router';
import { BookOpenCheck, ChevronDown, Download, LibraryBig, LoaderCircle, RefreshCw, Trash2 } from 'lucide-react';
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

function PackCard({
  active = false,
  busy,
  installedPack,
  onInstall,
  onRemove,
  onSelect,
  onTaskLanguageChange,
  onUpdate,
  pack,
  taskLanguages,
}: {
  active?: boolean;
  busy: boolean;
  installedPack?: InstalledPack;
  onInstall?: () => void;
  onRemove?: () => void;
  onSelect?: () => void;
  onTaskLanguageChange?: (language: string | null) => void;
  onUpdate?: () => void;
  pack: ManifestPack;
  taskLanguages: Record<string, string>;
}) {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'library' });
  const taskLanguage = taskLanguages[pack.id] ?? pack.language;
  const theoryLanguage = installedPack?.theoryLanguage ?? pack.theoryLanguage;

  return (
    <Card className={cn('flex flex-col', active && 'border-primary/50 bg-accent/20')}>
      <CardHeader>
        <div className='flex items-start justify-between gap-3'>
          <div className='min-w-0 space-y-1.5'>
            <CardTitle className='text-lg'>{pack.title}</CardTitle>
            <CardDescription className='line-clamp-3 leading-6'>{pack.description}</CardDescription>
          </div>
          <Badge variant={active ? 'default' : installedPack ? 'secondary' : 'outline'}>
            {active ? t('activeState') : installedPack ? t('installedState') : pack.language.toUpperCase()}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className='mt-auto space-y-3'>
        <div className='flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
          <Badge variant='outline'>v{pack.version}</Badge>
          {installedPack && <span>{t('installedVersion', { version: installedPack.version })}</span>}
          {installedPack && (
            <span>
              {t('updatedAt', {
                date: formatDate(installedPack.updatedAt, i18n.language, { dateStyle: 'medium' }),
              })}
            </span>
          )}
        </div>

        <p className='text-xs leading-5 text-muted-foreground'>
          {t('languageSummary', {
            theory: languageLabel(theoryLanguage, i18n.language),
            tasks: languageLabel(taskLanguage, i18n.language),
          })}
        </p>

        {installedPack && onTaskLanguageChange && (
          <div className='space-y-2'>
            <Label htmlFor={`task-language-${pack.id}`}>{t('taskLanguage')}</Label>
            <Select
              onValueChange={(value) => onTaskLanguageChange(value === 'default' ? null : value)}
              value={taskLanguages[pack.id] ?? 'default'}
            >
              <SelectTrigger id={`task-language-${pack.id}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='default'>
                  {t('taskLanguageDefault', { language: languageLabel(pack.language, i18n.language) })}
                </SelectItem>
                <SelectItem value='ru'>{languageLabel('ru', i18n.language)}</SelectItem>
                <SelectItem value='en'>{languageLabel('en', i18n.language)}</SelectItem>
              </SelectContent>
            </Select>
            <p className='text-xs leading-5 text-muted-foreground'>{t('taskLanguageHint')}</p>
          </div>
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
  const { packs, settings } = useStorage();
  const { data: installedRows } = useLiveQuery((q) => q.from({ pack: packs }));
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings }));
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
  const appSettings = (settingsRows ?? []).find((row) => row.id === 'app');

  const updateTaskLanguage = (packId: string, language: string | null) => {
    void settings
      .update('app', (draft) => {
        const taskLanguages = { ...(draft.taskLanguages ?? {}) };
        if (language) taskLanguages[packId] = language;
        else delete taskLanguages[packId];
        draft.taskLanguages = taskLanguages;
        draft.updatedAt = new Date().toISOString();
      })
      .when('settled');
  };

  const choose = (packId: string) => {
    selectSubject(packId);
    void navigate({ to: '/catalog' });
  };

  return (
    <div className='space-y-6'>
      <PageHeader description={t('subtitle')} title={t('title')} />

      <div className='flex flex-wrap items-center gap-2'>
        <Button disabled={loading} onClick={() => void refresh()} size='sm' variant='outline'>
          {loading ? <LoaderCircle className='animate-spin' /> : <RefreshCw />}
          {t('refresh')}
        </Button>
        {installed.size > 0 && <Badge variant='outline'>{t('installedCount', { count: installed.size })}</Badge>}
      </div>

      {error && (
        <div className='rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm break-words text-destructive'>
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            <LibraryBig className='size-4 text-primary' />
            {t('installed')}
          </CardTitle>
          <CardDescription>{t('installedHint')}</CardDescription>
        </CardHeader>
        <CardContent>
          {(installedRows ?? []).length === 0 ? (
            <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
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
                    onTaskLanguageChange={(language) => updateTaskLanguage(pack.id, language)}
                    onUpdate={() => remote && void install(remote)}
                    pack={remote ?? { ...pack, packUrl: '' }}
                    taskLanguages={appSettings?.taskLanguages ?? {}}
                  />
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            <Download className='size-4 text-primary' />
            {t('available')}
          </CardTitle>
          <CardDescription>{t('availableHint')}</CardDescription>
        </CardHeader>
        <CardContent>
          {available.length === 0 ? (
            <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
              {loading ? t('loading') : t('noPacks')}
            </p>
          ) : unpacked.length === 0 ? (
            <p className='rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground'>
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
                  taskLanguages={appSettings?.taskLanguages ?? {}}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Collapsible onOpenChange={setSourceOpen} open={sourceOpen}>
        <CollapsibleTrigger asChild>
          <Button className='w-full justify-between' type='button' variant='ghost'>
            {t('source')}
            <ChevronDown className={cn('transition-transform', sourceOpen && 'rotate-180')} />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className='pt-2'>
          <div className='space-y-2'>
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
