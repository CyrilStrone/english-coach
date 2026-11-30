import type { InstalledPack } from '@local/features/packs/packs.schema';
import { useStorage } from '@local/features/storage/storage.provider';

import { useLiveQuery } from '@tanstack/react-db';
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ACTIVE_KEY = 'openstudia:active-subject';

interface SubjectContextValue {
  activeId: string | null;
  activePack: InstalledPack | null;
  clearSubject: () => void;
  ready: boolean;
  selectSubject: (packId: string) => void;
}

const SubjectContext = createContext<SubjectContextValue | null>(null);

export function ProviderSubject({ children }: PropsWithChildren) {
  const { packs } = useStorage();
  const { data: packRows } = useLiveQuery((q) => q.from({ pack: packs }));
  const [activeId, setActiveId] = useState<string | null>(() => window.localStorage.getItem(ACTIVE_KEY));

  const activePack = useMemo(() => (packRows ?? []).find((pack) => pack.id === activeId) ?? null, [activeId, packRows]);

  useEffect(() => {
    if (packRows === undefined || !activeId || activePack) return;
    window.localStorage.removeItem(ACTIVE_KEY);
    setActiveId(null);
  }, [activeId, activePack, packRows]);

  const selectSubject = useCallback((packId: string) => {
    window.localStorage.setItem(ACTIVE_KEY, packId);
    setActiveId(packId);
  }, []);

  const clearSubject = useCallback(() => {
    window.localStorage.removeItem(ACTIVE_KEY);
    setActiveId(null);
  }, []);

  return (
    <SubjectContext.Provider
      value={{ activeId, activePack, clearSubject, ready: packRows !== undefined, selectSubject }}
    >
      {children}
    </SubjectContext.Provider>
  );
}

export function useSubject() {
  const context = useContext(SubjectContext);
  if (!context) throw new Error('useSubject must be used within ProviderSubject');
  return context;
}
