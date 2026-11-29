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
import { CardSessionSchema } from '@local/features/cards/cards.schema';
import { AppSettingsSchema } from '@local/features/settings/settings.schema';
import { useStorage } from '@local/features/storage/storage.provider';
import { AttemptSchema, GeneratedTestSchema } from '@local/features/tests/test.schema';
import { TheoryDrillSchema, TheorySessionSchema } from '@local/features/theory-drills/theory-drill.schema';
import { formatDate } from '@local/lib/utils';

import { useLiveQuery } from '@tanstack/react-db';
import { ChevronDown, Cloud, Eye, EyeOff, GitBranch, LoaderCircle, RefreshCw, ShieldAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { z } from 'zod';

import {
  ensurePrivateRepo,
  GitHubError,
  type GitHubRepoSummary,
  listBranches,
  listPrivateRepos,
  type RemoteSyncFile,
  readRemoteFile,
  writeRemoteFile,
} from './sync.github';
import { SYNC_SCHEMA_VERSION, type SyncConfig, type SyncData, type SyncFile } from './sync.schema';
import { getDeviceId, readSyncConfig, readSyncState, writeSyncConfig, writeSyncState } from './sync.storage';
import { decideSyncAction, hashSyncData, isSyncDataEmpty } from './sync.utils';

interface ReplaceableCollection<T extends { id: string }> {
  delete(keys: string[]): { when(state: 'settled'): Promise<unknown> };
  insert(values: T[]): { when(state: 'settled'): Promise<unknown> };
}

async function replaceRows<T extends { id: string }>(collection: ReplaceableCollection<T>, current: T[], next: T[]) {
  if (current.length > 0) {
    await collection.delete(current.map((row) => row.id)).when('settled');
  }
  if (next.length > 0) {
    await collection.insert(next).when('settled');
  }
}

export function SyncSettings() {
  const { t, i18n } = useTranslation('translation', { keyPrefix: 'sync' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { settings: settingsCollection, tests, attempts, cardSessions, theoryDrills, theorySessions } = useStorage();
  const { data: settingsRows } = useLiveQuery((q) => q.from({ settings: settingsCollection }));
  const { data: testRows } = useLiveQuery((q) => q.from({ test: tests }));
  const { data: attemptRows } = useLiveQuery((q) => q.from({ attempt: attempts }));
  const { data: cardSessionRows } = useLiveQuery((q) => q.from({ cardSession: cardSessions }));
  const { data: theoryDrillRows } = useLiveQuery((q) => q.from({ theoryDrill: theoryDrills }));
  const { data: theorySessionRows } = useLiveQuery((q) => q.from({ theorySession: theorySessions }));

  const [config, setConfig] = useState<SyncConfig>(readSyncConfig);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<string | null>(readSyncState()?.syncedAt ?? null);
  const [conflict, setConflict] = useState<{ remote: RemoteSyncFile; local: SyncData } | null>(null);
  const [repos, setRepos] = useState<GitHubRepoSummary[]>([]);
  const [branches, setBranches] = useState<string[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [emptyRepo, setEmptyRepo] = useState(false);
  const [showToken, setShowToken] = useState(false);

  const configValid = Boolean(
    config.repo.includes('/') && config.branch.trim() && config.path.trim() && config.token.trim(),
  );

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

  const buildData = (): SyncData | null => {
    const appSettings = settingsRows?.find((row) => row.id === 'app');
    if (!appSettings) return null;

    return {
      settings: AppSettingsSchema.parse(appSettings),
      tests: z.array(GeneratedTestSchema).parse(testRows ?? []),
      attempts: z.array(AttemptSchema).parse(attemptRows ?? []),
      cardSessions: z.array(CardSessionSchema).parse(cardSessionRows ?? []),
      theoryDrills: z.array(TheoryDrillSchema).parse(theoryDrillRows ?? []),
      theorySessions: z.array(TheorySessionSchema).parse(theorySessionRows ?? []),
    };
  };

  const buildFile = (data: SyncData): SyncFile => ({
    schemaVersion: SYNC_SCHEMA_VERSION,
    deviceId: getDeviceId(),
    generatedAt: new Date().toISOString(),
    data,
  });

  const applyData = async (data: SyncData) => {
    const existingSettings = settingsCollection.get('app');
    if (existingSettings) {
      await settingsCollection
        .update('app', (draft) => {
          Object.assign(draft, data.settings);
        })
        .when('settled');
    } else {
      await settingsCollection.insert(data.settings).when('settled');
    }

    await replaceRows(tests, testRows ?? [], data.tests);
    await replaceRows(attempts, attemptRows ?? [], data.attempts);
    await replaceRows(cardSessions, cardSessionRows ?? [], data.cardSessions);
    await replaceRows(theoryDrills, theoryDrillRows ?? [], data.theoryDrills);
    await replaceRows(theorySessions, theorySessionRows ?? [], data.theorySessions);
  };

  const markSynced = (sha: string, localHash: string, remoteHash: string) => {
    const syncedAt = new Date().toISOString();
    writeSyncState({ lastLocalHash: localHash, lastRemoteHash: remoteHash, sha, syncedAt });
    setLastSync(syncedAt);
  };

  const syncNow = async () => {
    if (!configValid) return;
    const localData = buildData();
    if (!localData) {
      setError(t('errors.noSettings'));
      return;
    }

    setBusy(true);
    setError(null);

    try {
      writeSyncConfig(config);
      await ensurePrivateRepo(config);
      const localHash = hashSyncData(localData);
      const remote = await readRemoteFile(config);
      const state = readSyncState();

      if (!remote) {
        const sha = await writeRemoteFile(config, buildFile(localData));
        markSynced(sha, localHash, localHash);
        toast.success(t('success'));
        return;
      }

      const remoteHash = hashSyncData(remote.file.data);
      const action = decideSyncAction({
        lastLocalHash: state?.lastLocalHash,
        lastRemoteHash: state?.lastRemoteHash,
        localHash,
        localHasProgress: !isSyncDataEmpty(localData),
        remoteHash,
        remoteHasProgress: !isSyncDataEmpty(remote.file.data),
      });

      if (action === 'none') {
        markSynced(remote.sha, localHash, remoteHash);
        toast.message(t('alreadySynced'));
        return;
      }

      if (action === 'pull') {
        await applyData(remote.file.data);
        markSynced(remote.sha, remoteHash, remoteHash);
        toast.success(t('pulled'));
        return;
      }

      if (action === 'push') {
        const sha = await writeRemoteFile(config, buildFile(localData), remote.sha);
        markSynced(sha, localHash, localHash);
        toast.success(t('pushed'));
        return;
      }

      setConflict({ local: localData, remote });
    } catch (reason) {
      if (reason instanceof GitHubError && reason.message === 'repository_not_private') {
        setError(t('errors.privateRepo'));
        toast.error(tCommon('error'), { description: t('errors.privateRepo') });
        return;
      }

      if (reason instanceof GitHubError && (reason.status === 409 || reason.status === 422)) {
        try {
          const remote = await readRemoteFile(config);
          if (remote) {
            setConflict({ local: localData, remote });
            return;
          }
        } catch {
          /* fall through to the visible error */
        }
      }

      const message = reason instanceof Error ? reason.message : String(reason);
      setError(message);
      toast.error(tCommon('error'), { description: message });
    } finally {
      setBusy(false);
    }
  };

  const resolveUseRemote = async () => {
    if (!conflict) return;
    setBusy(true);
    try {
      await applyData(conflict.remote.file.data);
      const remoteHash = hashSyncData(conflict.remote.file.data);
      markSynced(conflict.remote.sha, remoteHash, remoteHash);
      setConflict(null);
      toast.success(t('pulled'));
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      setError(message);
      toast.error(tCommon('error'), { description: message });
    } finally {
      setBusy(false);
    }
  };

  const resolveUseLocal = async () => {
    if (!conflict) return;
    setBusy(true);
    try {
      const sha = await writeRemoteFile(config, buildFile(conflict.local), conflict.remote.sha);
      const localHash = hashSyncData(conflict.local);
      markSynced(sha, localHash, localHash);
      setConflict(null);
      toast.success(t('pushed'));
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      setError(message);
      toast.error(tCommon('error'), { description: message });
    } finally {
      setBusy(false);
    }
  };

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
      const message = reason instanceof Error ? reason.message : String(reason);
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

  return (
    <div className='space-y-6'>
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
              <div className='space-y-2'>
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
              <div className='space-y-2'>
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

          <div className='flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/5 p-3 text-xs leading-5 text-muted-foreground'>
            <ShieldAlert className='mt-0.5 size-4 shrink-0 text-warning' />
            <p>{t('security')}</p>
          </div>

          <Button
            className='w-full'
            disabled={!configValid || busy}
            onClick={() => void syncNow()}
            size='lg'
            type='button'
          >
            {busy ? <LoaderCircle className='animate-spin' /> : <RefreshCw />}
            {busy ? t('syncing') : t('action')}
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
            <GitBranch className='size-4 text-primary' />
            {t('how.title')}
          </CardTitle>
        </CardHeader>
        <CardContent className='space-y-2 text-sm leading-6 text-muted-foreground'>
          <p>{t('how.noAuto')}</p>
          <p>{t('how.conflict')}</p>
          <p>{t('how.apiKey')}</p>
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(conflict)}
        onOpenChange={(open) => {
          if (!open && !busy) setConflict(null);
        }}
      >
        <AlertDialogContent className='max-w-lg'>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('conflict.title')}</AlertDialogTitle>
            <AlertDialogDescription>{t('conflict.text')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className='flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end'>
            <AlertDialogCancel className='w-full sm:w-auto' disabled={busy}>
              {tCommon('cancel')}
            </AlertDialogCancel>
            <AlertDialogAction
              className='w-full sm:w-auto'
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                void resolveUseRemote();
              }}
            >
              {t('conflict.useRemote')}
            </AlertDialogAction>
            <AlertDialogAction
              className='w-full bg-destructive text-destructive-foreground hover:bg-destructive/90 sm:w-auto'
              disabled={busy}
              onClick={(event) => {
                event.preventDefault();
                void resolveUseLocal();
              }}
            >
              {t('conflict.useLocal')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
