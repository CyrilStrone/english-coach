import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@local/components/ui/select';
import { useLanguage } from '@local/contexts/context-language';
import { LIST_LANGUAGE } from '@local/core/consts';
import type { ILanguageKeys } from '@local/core/types';

import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function SelectLanguage({ compact = false }: { compact?: boolean }) {
  const { changeLng, lng } = useLanguage(['changeLng', 'lng']);
  const { t } = useTranslation('translation');
  const activeLanguage = LIST_LANGUAGE.find((language) => language.value === lng);
  const shortLabel = activeLanguage?.label.replace(/\s*\(.*\)$/, '') ?? activeLanguage?.label ?? lng;

  return (
    <Select value={lng} onValueChange={(value) => changeLng(value as ILanguageKeys)}>
      <SelectTrigger
        aria-label={`${t('language.label')}: ${activeLanguage?.label ?? lng}`}
        className={compact ? 'w-[116px] shrink-0' : 'w-full'}
        size='sm'
        title={activeLanguage?.label}
      >
        <span className='flex min-w-0 items-center gap-2'>
          <Languages className='size-4 shrink-0 text-muted-foreground' />
          {compact ? <span className='truncate text-xs font-medium'>{shortLabel}</span> : <SelectValue />}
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
