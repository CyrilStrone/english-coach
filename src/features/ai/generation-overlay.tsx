import { Button } from '@local/components/ui/button';

import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

function RingLoader() {
  return <div aria-hidden className='size-20 animate-spin rounded-full border-4 border-primary/20 border-t-primary' />;
}

function DotsLoader() {
  return (
    <div aria-hidden className='flex items-end gap-2'>
      {[0, 1, 2].map((index) => (
        <span
          className='size-3 animate-bounce rounded-full bg-primary'
          key={index}
          style={{ animationDelay: `${index * 120}ms`, animationDuration: '900ms' }}
        />
      ))}
    </div>
  );
}

function BarsLoader() {
  return (
    <div aria-hidden className='flex h-20 items-center gap-1.5'>
      {[0, 1, 2, 3, 4].map((index) => (
        <span
          className='w-1.5 animate-bounce rounded-full bg-primary'
          key={index}
          style={{
            animationDelay: `${index * 100}ms`,
            animationDuration: '900ms',
            height: `${24 + (index % 3) * 18}px`,
          }}
        />
      ))}
    </div>
  );
}

function OrbitLoader() {
  return (
    <div aria-hidden className='relative size-20'>
      <div className='absolute inset-0 rounded-full border-4 border-primary/20' />
      <div className='absolute inset-0 animate-spin rounded-full'>
        <span className='absolute top-0 left-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary' />
      </div>
    </div>
  );
}

function PulseLoader() {
  return (
    <div aria-hidden className='relative flex size-20 items-center justify-center'>
      <span className='absolute inset-0 animate-ping rounded-full bg-primary/30' />
      <span className='relative size-10 rounded-full bg-primary' />
    </div>
  );
}

const LOADERS = [RingLoader, DotsLoader, BarsLoader, OrbitLoader, PulseLoader];

/** Full-screen AI generation loader; closing it does not cancel the request. */
export function GenerationOverlay({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation('translation', { keyPrefix: 'ai.generation' });
  const [Loader] = useState(() => LOADERS[Math.floor(Math.random() * LOADERS.length)]);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      aria-label={t('loading')}
      aria-modal='true'
      className='fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-background/90 p-6 text-center backdrop-blur'
      role='dialog'
    >
      <Button
        aria-label={t('close')}
        className='absolute top-4 right-4'
        onClick={onClose}
        ref={closeRef}
        size='icon'
        type='button'
        variant='ghost'
      >
        <X />
      </Button>

      <Loader />

      <div className='space-y-1'>
        <p className='text-lg font-semibold'>{t('loading')}</p>
        <p className='max-w-sm text-sm leading-6 text-muted-foreground'>{t('loadingHint')}</p>
      </div>
    </div>
  );
}
