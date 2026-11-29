import { useStorage } from '@local/features/storage/storage.provider';

import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useState } from 'react';

import { type Manifest, type ManifestPack } from './packs.schema';
import { installPack, loadManifest, readContentSource, uninstallPack, writeContentSource } from './packs.service';

interface PacksContextValue {
  error: string | null;
  installingId: string | null;
  install: (pack: ManifestPack) => Promise<void>;
  loading: boolean;
  manifest: Manifest | null;
  refresh: () => Promise<void>;
  remove: (packId: string) => Promise<void>;
  setSource: (url: string) => Promise<void>;
  sourceUrl: string;
}

const PacksContext = createContext<PacksContextValue | null>(null);

export function ProviderPacks({ children }: PropsWithChildren) {
  const storage = useStorage();
  const [sourceUrl, setSourceUrlState] = useState(readContentSource);
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [installingId, setInstallingId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setManifest(await loadManifest(sourceUrl));
    } catch (reason) {
      setManifest(null);
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoading(false);
    }
  }, [sourceUrl]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setSource = useCallback(async (url: string) => {
    const raw = url.trim();
    if (!raw) return;

    let next: string;
    try {
      next = new URL(raw, window.location.href).toString();
    } catch {
      setError('Invalid manifest URL');
      return;
    }

    writeContentSource(next);
    setSourceUrlState(next);
    setManifest(null);
    setError(null);
    setLoading(true);
    try {
      setManifest(await loadManifest(next));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  const install = useCallback(
    async (pack: ManifestPack) => {
      setInstallingId(pack.id);
      setError(null);
      try {
        await installPack(storage, sourceUrl, pack);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason));
      } finally {
        setInstallingId(null);
      }
    },
    [sourceUrl, storage],
  );

  const remove = useCallback(
    async (packId: string) => {
      setInstallingId(packId);
      setError(null);
      try {
        await uninstallPack(storage, packId);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason));
      } finally {
        setInstallingId(null);
      }
    },
    [storage],
  );

  return (
    <PacksContext.Provider
      value={{
        error,
        install,
        installingId,
        loading,
        manifest,
        refresh,
        remove,
        setSource,
        sourceUrl,
      }}
    >
      {children}
    </PacksContext.Provider>
  );
}

export function usePacks() {
  const context = useContext(PacksContext);
  if (!context) throw new Error('usePacks must be used within ProviderPacks');
  return context;
}
