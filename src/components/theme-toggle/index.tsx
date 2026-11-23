import { Button } from '@local/components/ui/button';
import { useTheme } from '@local/contexts/context-theme';

import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { t } = useTranslation('translation', { keyPrefix: 'theme' });

  return (
    <Button aria-label={t('toggle')} onClick={toggleTheme} size={compact ? 'icon-sm' : 'icon'} variant='ghost'>
      {resolvedTheme === 'dark' ? <Sun /> : <Moon />}
    </Button>
  );
}
