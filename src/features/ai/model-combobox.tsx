import { Button } from '@local/components/ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@local/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@local/components/ui/popover';
import { cn } from '@local/lib/utils';

import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

export function ModelCombobox({
  id,
  value,
  models,
  disabled,
  placeholder,
  onChange,
}: {
  id?: string;
  value: string;
  models: string[];
  disabled?: boolean;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation('translation', { keyPrefix: 'ai.provider' });
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const source = query ? models.filter((model) => model.toLowerCase().includes(query)) : models;
    return source.slice(0, 80);
  }, [models, search]);

  const manualValue = search.trim();
  const canUseManual =
    manualValue.length > 0 && !models.some((model) => model.toLowerCase() === manualValue.toLowerCase());

  const choose = (model: string) => {
    onChange(model);
    setSearch('');
    setOpen(false);
  };

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger asChild>
        <Button
          aria-expanded={open}
          className='w-full justify-between font-normal'
          disabled={disabled}
          id={id}
          role='combobox'
          type='button'
          variant='outline'
        >
          <span className={cn('truncate', !value && 'text-muted-foreground')}>
            {value || placeholder || t('modelPlaceholder')}
          </span>
          <ChevronsUpDown className='size-4 shrink-0 text-muted-foreground' />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align='start'
        className='w-[var(--radix-popover-trigger-width)] overflow-hidden p-0'
        sideOffset={4}
      >
        <Command className='rounded-none' shouldFilter={false}>
          <CommandInput onValueChange={setSearch} placeholder={t('modelSearch')} value={search} />
          <CommandList>
            <CommandEmpty>{t('modelsEmpty')}</CommandEmpty>
            <CommandGroup>
              {filtered.map((model) => (
                <CommandItem key={model} onSelect={() => choose(model)} value={model}>
                  <Check className={cn('size-4', value === model ? 'opacity-100' : 'opacity-0')} />
                  <span className='truncate'>{model}</span>
                </CommandItem>
              ))}
              {canUseManual && (
                <CommandItem onSelect={() => choose(manualValue)} value={`__manual__${manualValue}`}>
                  <Plus className='size-4' />
                  <span className='truncate'>{t('useCustomModel', { model: manualValue })}</span>
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
