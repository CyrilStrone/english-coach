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
import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@local/components/ui/collapsible';
import { Input } from '@local/components/ui/input';
import { Label } from '@local/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@local/components/ui/select';
import { Separator } from '@local/components/ui/separator';
import { Switch } from '@local/components/ui/switch';
import { useSync } from '@local/features/sync/sync.provider';
import { formatDate } from '@local/lib/utils';

import {
  Bell,
  ChevronDown,
  Cloud,
  Eye,
  EyeOff,
  GitBranch,
  History,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import {
  GitHubError,
  type GitHubRepoSummary,
  listBranches,
  listPrivateRepos,
  listRemoteCommits,
  type RemoteSyncCommit,
  readRemoteFileAt,
} from './sync.github';
import type { SyncConfig, SyncData } from './sync.schema';
import { isSyncConfigValid, readSyncConfig, writeSyncConfig } from './sync.storage';

interface AutoSyncRowProps {
  checked: boolean;
  disabled: boolean;
  hint: string;
  id: string;
  onCheckedChange: (checked: boolean) => void;
  title: string;
}

function messageOf(reason: unknown) {
  return reason instanceof Error ? reason.message : String(reason);
}

function AutoSyncRow({ checked, disabled, hint, id, onCheckedChange, title }: AutoSyncRowProps) {
  return (
    <div className='flex items-start justify-between gap-4 rounded-xl border p-3'>
      <div className='min-w-0 space-y-1'>
        <Label className='leading-5' htmlFor={id}>
          {title}
        </Label>
        <p className='text-xs leading-5 text-muted-foreground'>{hint}</p>
      </div>
      <Switch checked={checked} disabled={disabled} id={id} onCheckedChange={onCheckedChange} />
    </div>
  );
}

export function SyncSettings() {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'sync' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { syncing, lastSync, preferences, setPreferences, syncNow, restoreVersion } = useSync();

  const [config, setConfig] = useState<SyncConfig>(readSyncConfig);
  const [error, setError] = useState<string | null>(null);
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [emptyRepo, setEmptyRepo] = useState(false);
  const [showToken, setShowToken] = useState(false);

  const [commits, setCommits] = useState<RemoteSyncCommit[] | null>(null);
  const [loadingCommits, setLoadingCommits] = useState(false);
  const [selectedSha, setSelectedSha] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ data: SyncData; generatedAt: string } | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const configValid = isSyncConfigValid(config);

  const repoOptions = useMemo(() => {
    if (repos.length === 0 && config.repo) {
      return [{ defaultBranch: config.branch || 'main', fullName: config.repo }];
    }

    if (config.repo && !repos.some((repo) => repo.fullName === config.repo)) {
      return [{ defaultBranch: config.branch || 'main', fullName: config.repo }, ...repos];
    }

    return repos;
  }, [config.branch, config.repo, repos]);

  const branchOptions = useMemo(() => {
    if (branches.length === 0 && config.branch) return [config.branch];
    if (config.branch && !branches.includes(config.branch)) return [config.branch, ...branches];
    return branches;
  }, [branches, config.branch]);

  useEffect(() => {
    if (!configValid) return;

    try {
      writeSyncConfig(config);
    } catch {
      /* keep the last valid config while the form is being edited */
    }
  }, [config, configValid]);

  const loadBranchesFor = async (repoFullName: string, preferredBranch?: string, defaultBranch = 'main') => {
    setLoadingBranches(true);
    setBranches([]);
    setEmptyRepo(false);

    try {
      const names = await listBranches({ ...config, repo: repoFullName });
      const nextBranch =
        preferredBranch && names.includes(preferredBranch) ? preferredBranch : (names[0] ?? defaultBranch);
      setBranches(names.length > 0 ? names : [defaultBranch]);
      setEmptyRepo(names.length === 0);
      setConfig((current) => ({ ...current, branch: nextBranch, repo: repoFullName }));
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      setError(message);
      toast.error(tCommon('error'), { description: message });
    } finally {
      setLoadingBranches(false);
    }
  };

  const selectRepo = (repo: GitHubRepoSummary) => {
    setBranches([]);
    setEmptyRepo(false);
    setConfig((current) => ({ ...current, branch: '', repo: repo.fullName }));
    void loadBranchesFor(repo.fullName, repo.defaultBranch, repo.defaultBranch);
  };

  const loadRepos = async () => {
    if (!config.token.trim()) return;

    setLoadingRepos(true);
    setError(null);
    try {
      const list = await listPrivateRepos(config.token);
      setRepos(list);

      if (list.length === 0) {
        setError(t('errors.noRepos'));
        setBranches([]);
        setEmptyRepo(false);
        setConfig((current) => ({ ...current, branch: '', repo: '' }));
        return;
      }

      const currentRepo = list.find((repo) => repo.fullName === config.repo);
      if (currentRepo) {
        void loadBranchesFor(
          currentRepo.fullName,
          config.branch || currentRepo.defaultBranch,
          currentRepo.defaultBranch,
        );
      } else if (list.length === 1) {
        selectRepo(list[0]);
      } else {
        setBranches([]);
        setEmptyRepo(false);
        setConfig((current) => ({ ...current, branch: '', repo: '' }));
      }
    } catch (reason) {
      const message =
        reason instanceof GitHubError ? reason.message : reason instanceof Error ? reason.message : String(reason);
      setError(message);
      toast.error(tCommon('error'), { description: message });
    } finally {
      setLoadingRepos(false);
    }
  };

  const handleRepoChange = (fullName: string) => {
    const repo = repos.find((item) => item.fullName === fullName);
    if (repo) selectRepo(repo);
  };

  const handleTokenChange = (token: string) => {
    setConfig((current) => ({ ...current, branch: '', repo: '', token }));
    setRepos([]);
    setBranches([]);
    setEmptyRepo(false);
  };

  const patchConfig = (patch: Partial<SyncConfig>) => setConfig((current) => ({ ...current, ...patch }));

  const loadVersions = async () => {
    if (!configValid) return;

    setLoadingCommits(true);
    setHistoryError(null);
    try {
      const list = await listRemoteCommits(config);
      setCommits(list);
      setSelectedSha((current) =>
        current && list.some((commit) => commit.sha === current) ? current : (list[0]?.sha ?? null),
      );
    } catch (reason) {
      setHistoryError(messageOf(reason));
    } finally {
      setLoadingCommits(false);
    }
  };

  useEffect(() => {
    if (!selectedSha || !configValid) {
      setPreview(null);
      setPreviewError(null);
      return;
    }

    let active = true;
    setLoadingPreview(true);
    setPreview(null);
    setPreviewError(null);

    readRemoteFileAt(config, selectedSha)
      .then((file) => {
        if (active && file) setPreview({ data: file.file.data, generatedAt: file.file.generatedAt });
      })
      .catch((reason: unknown) => {
        if (!active) return;
        setPreviewError(
          reason instanceof GitHubError && reason.message === 'snapshot_incompatible'
            ? t('history.unsupported')
            : messageOf(reason),
        );
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });

    return () => {
      active = false;
    };
  }, [config, configValid, selectedSha, t]);

  const restore = async () => {
    if (!selectedSha) return;

    setRestoring(true);
    setHistoryError(null);
    try {
      await restoreVersion(config, selectedSha);
      setConfirmOpen(false);
      await loadVersions();
    } catch (reason) {
      setConfirmOpen(false);
      const message = messageOf(reason);
      setHistoryError(message);
      toast.error(tCommon('error'), { description: message });
    } finally {
      setRestoring(false);
    }
  };

  const selectedCommit = commits?.find((commit) => commit.sha === selectedSha) ?? null;

  return (
    <div className='grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]'>
      <div className='min-w-0 space-y-6'>
        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <GitBranch className='size-4 text-primary' />
              {t('setup.title')}
            </CardTitle>
            <CardDescription>{t('setup.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className='list-decimal space-y-2 pl-5 text-sm leading-6 text-muted-foreground'>
              <li>
                {t('setup.repo')}{' '}
                <a
                  className='break-words font-medium text-primary underline underline-offset-4'
                  href='https://github.com/new'
                  rel='noreferrer'
                  target='_blank'
                >
                  github.com/new
                </a>{' '}
                {t('setup.repoAfter')}
              </li>
              <li>
                {t('setup.token')}{' '}
                <a
                  className='break-words font-medium text-primary underline underline-offset-4'
                  href='https://github.com/settings/personal-access-tokens/new'
                  rel='noreferrer'
                  target='_blank'
                >
                  github.com/settings/personal-access-tokens/new
                </a>{' '}
                {t('setup.tokenAfter')}
              </li>
              <li>{t('setup.permissions')}</li>
              <li>{t('setup.finish')}</li>
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <Cloud className='size-4 text-primary' />
              {t('title')}
            </CardTitle>
            <CardDescription>{t('description')}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='space-y-4'>
              <div className='space-y-2'>
                <Label htmlFor='sync-token'>{t('token')}</Label>
                <div className='relative'>
                  <Input
                    autoComplete='off'
                    className='pr-10'
                    id='sync-token'
                    onChange={(event) => handleTokenChange(event.target.value)}
                    placeholder='github_pat_...'
                    type={showToken ? 'text' : 'password'}
                    value={config.token}
                  />
                  <Button
                    aria-label={t('showToken')}
                    className='absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground'
                    onClick={() => setShowToken((value) => !value)}
                    size='icon-sm'
                    type='button'
                    variant='ghost'
                  >
                    {showToken ? <EyeOff /> : <Eye />}
                  </Button>
                </div>
                <p className='text-xs leading-5 text-muted-foreground'>{t('tokenHint')}</p>
              </div>

              <Button
                className='w-full'
                disabled={!config.token.trim() || loadingRepos}
                onClick={() => void loadRepos()}
                type='button'
                variant='outline'
              >
                {loadingRepos ? <LoaderCircle className='animate-spin' /> : <RefreshCw />}
                {loadingRepos ? t('loadingRepos') : repos.length > 0 ? t('reloadRepos') : t('loadRepos')}
              </Button>

              <div className='grid gap-4 sm:grid-cols-2'>
                <div className='min-w-0 space-y-2'>
                  <Label htmlFor='sync-repo'>{t('repo')}</Label>
                  <Select
                    disabled={repoOptions.length === 0 || loadingRepos}
                    onValueChange={handleRepoChange}
                    value={config.repo}
                  >
                    <SelectTrigger id='sync-repo'>
                      <SelectValue placeholder={t('repoPlaceholder')} />
                    </SelectTrigger>
                    <SelectContent>
                      {repoOptions.map((repo) => (
                        <SelectItem key={repo.fullName} value={repo.fullName}>
                          {repo.fullName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className='text-xs leading-5 text-muted-foreground'>{t('repoHint')}</p>
                </div>
                <div className='min-w-0 space-y-2'>
                  <Label htmlFor='sync-branch'>{t('branch')}</Label>
                  <Select
                    disabled={!config.repo || branchOptions.length === 0 || loadingBranches}
                    onValueChange={(value) => patchConfig({ branch: value })}
                    value={config.branch}
                  >
                    <SelectTrigger id='sync-branch'>
                      <SelectValue placeholder={loadingBranches ? t('loadingBranches') : t('branchPlaceholder')} />
                    </SelectTrigger>
                    <SelectContent>
                      {branchOptions.map((branch) => (
                        <SelectItem key={branch} value={branch}>
                          {branch}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {emptyRepo && <p className='text-xs leading-5 text-warning'>{t('emptyRepoHint')}</p>}
                </div>
              </div>

              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Button className='w-full justify-between' type='button' variant='ghost'>
                    {t('advanced')}
                    <ChevronDown />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className='pt-2'>
                  <div className='space-y-2'>
                    <Label htmlFor='sync-path'>{t('path')}</Label>
                    <Input
                      autoComplete='off'
                      id='sync-path'
                      onChange={(event) => patchConfig({ path: event.target.value })}
                      value={config.path}
                    />
                    <p className='text-xs leading-5 text-muted-foreground'>{t('pathHint')}</p>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>

            <Button
              className='w-full'
              disabled={!configValid || syncing}
              onClick={() => void syncNow(config)}
              size='lg'
              type='button'
            >
              {syncing ? <LoaderCircle className='animate-spin' /> : <RefreshCw />}
              {syncing ? t('syncing') : t('action')}
            </Button>

            {lastSync && (
              <p className='text-center text-xs text-muted-foreground'>
                {t('lastSync', {
                  date: formatDate(lastSync, i18n.language, { dateStyle: 'medium', timeStyle: 'short' }),
                })}
              </p>
            )}

            {error && (
              <div className='rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm break-words text-destructive'>
                {error}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <History className='size-4 text-primary' />
              {t('history.title')}
            </CardTitle>
            <CardDescription>{t('history.description')}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            <Button
              className='w-full'
              disabled={!configValid || loadingCommits || syncing}
              onClick={() => void loadVersions()}
              type='button'
              variant='outline'
            >
              {loadingCommits ? <LoaderCircle className='animate-spin' /> : <History />}
              {loadingCommits ? t('history.loading') : commits ? t('history.reload') : t('history.load')}
            </Button>

            {commits &&
              (commits.length === 0 ? (
                <p className='rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground'>
                  {t('history.empty')}
                </p>
              ) : (
                <div className='space-y-3'>
                  <div className='space-y-2'>
                    <Label htmlFor='sync-version'>{t('history.version')}</Label>
                    <Select
                      disabled={loadingCommits || restoring || syncing}
                      onValueChange={setSelectedSha}
                      value={selectedSha ?? ''}
                    >
                      <SelectTrigger id='sync-version'>
                        <SelectValue placeholder={t('history.pick')} />
                      </SelectTrigger>
                      <SelectContent>
                        {commits.map((commit) => (
                          <SelectItem key={commit.sha} value={commit.sha}>
                            {formatDate(commit.date, i18n.language, { dateStyle: 'medium', timeStyle: 'short' })} ·{' '}
                            {commit.sha.slice(0, 7)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className='rounded-xl border bg-muted/40 p-3 text-sm'>
                    {loadingPreview ? (
                      <p className='flex items-center gap-2 text-muted-foreground'>
                        <LoaderCircle className='size-4 animate-spin' />
                        {t('history.loadingVersion')}
                      </p>
                    ) : preview ? (
                      <div className='space-y-1'>
                        <p className='text-xs text-muted-foreground'>
                          {t('history.createdAt', {
                            date: formatDate(preview.generatedAt, i18n.language, {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            }),
                          })}
                        </p>
                        <p>
                          {t('history.counts', {
                            attempts: preview.data.packAttempts.length,
                            packs: preview.data.packs.length,
                            practice: preview.data.practiceSessions.length,
                            sets: preview.data.packTestSets.length,
                          })}
                        </p>
                      </div>
                    ) : previewError ? (
                      <p className='text-destructive'>{previewError}</p>
                    ) : (
                      <p className='text-muted-foreground'>{t('history.previewEmpty')}</p>
                    )}
                  </div>

                  <Button
                    className='w-full'
                    disabled={!selectedSha || !preview || loadingPreview || restoring || syncing}
                    onClick={() => setConfirmOpen(true)}
                    type='button'
                  >
                    {restoring || syncing ? <LoaderCircle className='animate-spin' /> : <RotateCcw />}
                    {restoring ? t('history.restoring') : t('history.restore')}
                  </Button>
                </div>
              ))}

            {historyError && (
              <div className='rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm break-words text-destructive'>
                {historyError}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <RefreshCw className='size-4 text-primary' />
              {t('auto.title')}
            </CardTitle>
            <CardDescription>{t('auto.description')}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            <AutoSyncRow
              checked={preferences.autoOnLaunch}
              disabled={!configValid}
              hint={t('auto.onLaunchHint')}
              id='sync-auto-launch'
              onCheckedChange={(checked) => setPreferences({ autoOnLaunch: checked })}
              title={t('auto.onLaunch')}
            />
            <Separator />
            <AutoSyncRow
              checked={preferences.autoOnEvent}
              disabled={!configValid}
              hint={t('auto.onEventHint')}
              id='sync-auto-event'
              onCheckedChange={(checked) => setPreferences({ autoOnEvent: checked })}
              title={t('auto.onEvent')}
            />
            {!configValid && <p className='text-xs leading-5 text-muted-foreground'>{t('auto.disabled')}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <Bell className='size-4 text-primary' />
              {t('notifications.title')}
            </CardTitle>
            <CardDescription>{t('notifications.description')}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-3'>
            <AutoSyncRow
              checked={preferences.notifications}
              disabled={false}
              hint={t('notifications.hint')}
              id='sync-notifications'
              onCheckedChange={(checked) => setPreferences({ notifications: checked })}
              title={t('notifications.show')}
            />
            <p className='text-xs leading-5 text-muted-foreground'>{t('notifications.errors')}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className='flex items-center gap-2'>
              <GitBranch className='size-4 text-primary' />
              {t('how.title')}
            </CardTitle>
          </CardHeader>
          <CardContent className='space-y-2 text-sm leading-6 text-muted-foreground'>
            <p>{t('how.auto')}</p>
            <p>{t('how.conflict')}</p>
            <p>{t('how.apiKey')}</p>
          </CardContent>
        </Card>
      </div>

      <div className='space-y-6 lg:sticky lg:top-8 lg:self-start'>
        <Card className='border-warning/30 bg-warning/5'>
          <CardHeader>
            <CardTitle className='flex items-center gap-2 text-warning'>
              <ShieldAlert className='size-4' />
              {t('security.title')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className='text-sm leading-6 text-muted-foreground'>{t('security.text')}</p>
          </CardContent>
        </Card>
      </div>

      <AlertDialog
        onOpenChange={(open) => {
          if (!open && !restoring) setConfirmOpen(false);
        }}
        open={confirmOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('history.confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('history.confirmText', {
                date: selectedCommit
                  ? formatDate(selectedCommit.date, i18n.language, { dateStyle: 'medium', timeStyle: 'short' })
                  : '',
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={restoring}>{tCommon('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={restoring}
              onClick={(event) => {
                event.preventDefault();
                void restore();
              }}
            >
              {restoring ? <LoaderCircle className='animate-spin' /> : <RotateCcw />}
              {t('history.confirmAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
