import { useTheme } from '@local/contexts/context-theme';

import { Toaster as Sonner, type ToasterProps } from 'sonner';

export function Toaster(props: ToasterProps) {
  const { resolvedTheme } = useTheme();

  return (
    <Sonner
      className='toaster group'
      closeButton
      mobileOffset={{ bottom: 88, right: 16 }}
      offset={{ bottom: 16, right: 16 }}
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
