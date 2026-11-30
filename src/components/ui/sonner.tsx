import { useTheme } from '@local/contexts/context-theme';

import { useEffect, useState } from 'react';
import { Toaster as Sonner, type ToasterProps } from 'sonner';

/** The floating mobile tab bar is visible below `lg`, so toasts must clear it. */
const COMPACT_QUERY = '(max-width: 1023px)';
const COMPACT_OFFSET = { bottom: 'calc(env(safe-area-inset-bottom) + 6.5rem)', right: 16 } as const;
const DESKTOP_OFFSET = { bottom: 16, right: 16 } as const;

function useCompactLayout() {
  const [compact, setCompact] = useState(() => window.matchMedia(COMPACT_QUERY).matches);

  useEffect(() => {
    const media = window.matchMedia(COMPACT_QUERY);
    const onChange = () => setCompact(media.matches);

    onChange();
    media.addEventListener('change', onChange);
    window.addEventListener('resize', onChange);
    return () => {
      media.removeEventListener('change', onChange);
      window.removeEventListener('resize', onChange);
    };
  }, []);

  return compact;
}

export function Toaster(props: ToasterProps) {
  const { resolvedTheme } = useTheme();
  const compact = useCompactLayout();
  const offset = compact ? COMPACT_OFFSET : DESKTOP_OFFSET;

  return (
    <Sonner
      className='toaster group'
      closeButton
      mobileOffset={offset}
      offset={offset}
      position='bottom-right'
      richColors
      theme={resolvedTheme}
      toastOptions={{
        classNames: {
          toast: 'group toast border-border bg-card text-card-foreground shadow-lg',
          title: 'break-words',
          description: 'break-words text-muted-foreground',
          actionButton: 'bg-primary text-primary-foreground',
          cancelButton: 'bg-muted text-muted-foreground',
        },
      }}
      {...props}
    />
  );
}
