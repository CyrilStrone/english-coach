import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';

interface RunActivityContextValue {
  active: boolean;
  register: () => () => void;
}

const RunActivityContext = createContext<RunActivityContextValue | null>(null);

export function ProviderRunActivity({ children }: PropsWithChildren) {
  const [count, setCount] = useState(0);

  const register = useCallback(() => {
    let released = false;
    setCount((current) => current + 1);

    return () => {
      if (released) return;
      released = true;
      setCount((current) => Math.max(0, current - 1));
    };
  }, []);

  const value = useMemo(() => ({ active: count > 0, register }), [count, register]);

  return <RunActivityContext.Provider value={value}>{children}</RunActivityContext.Provider>;
}

export function useRunActivity(active: boolean) {
  const context = useContext(RunActivityContext);
  if (!context) throw new Error('useRunActivity must be used within ProviderRunActivity');

  const { register } = context;
  useEffect(() => {
    if (!active) return;
    return register();
  }, [active, register]);
}

export function useIsRunActive() {
  const context = useContext(RunActivityContext);
  if (!context) throw new Error('useIsRunActive must be used within ProviderRunActivity');
  return context.active;
}
