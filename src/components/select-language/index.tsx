import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@local/components/ui/select';
import { useLanguage } from '@local/contexts/context-language';
import { LIST_LANGUAGE } from '@local/core/consts';
import type { ILanguageKeys } from '@local/core/types';

import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function SelectLanguage({ compact = false }: { compact?: boolean }) {
  const { changeLng, lng } = useLanguage(['changeLng', 'lng']);
  const { t } = useTranslation('translation');

  return (
    <Select value={lng} onValueChange={(value) => changeLng(value as ILanguageKeys)}>
      <SelectTrigger aria-label={t('language.label')} className={compact ? 'w-[126px]' : 'w-full'} size='sm'>
        <span className='flex items-center gap-2'>
          <Languages className='size-4 text-muted-foreground' />
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent>
        {LIST_LANGUAGE.map((language) => (
          <SelectItem key={language.value} value={language.value}>
            {language.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
