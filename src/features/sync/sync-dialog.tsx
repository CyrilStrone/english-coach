import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@local/components/ui/alert-dialog';
import { useIsRunActive } from '@local/contexts/context-run-activity';

import { useTranslation } from 'react-i18next';

import { useSync } from './sync.provider';

export function SyncDialog() {
  const { t } = useTranslation('translation', { keyPrefix: 'sync' });
  const { conflict, error, dismissError, resolveUseLocal, resolveUseRemote, syncing } = useSync();
  const runActive = useIsRunActive();

  const open = !runActive && Boolean(conflict || error);

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (next || syncing || conflict) return;
        if (error) dismissError();
      }}
    >
      <AlertDialogContent className='max-w-lg'>
        {conflict ? (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('conflict.title')}</AlertDialogTitle>
              <AlertDialogDescription>{t('conflict.text')}</AlertDialogDescription>
            </AlertDialogHeader>
            <div className='flex flex-col gap-2'>
              <AlertDialogAction
                className='w-full'
                disabled={syncing}
                onClick={(event) => {
                  event.preventDefault();
                  void resolveUseRemote();
                }}
              >
                {t('conflict.useRemote')}
              </AlertDialogAction>
              <AlertDialogAction
                className='w-full bg-destructive text-destructive-foreground hover:bg-destructive/90'
                disabled={syncing}
                onClick={(event) => {
                  event.preventDefault();
                  void resolveUseLocal();
                }}
              >
                {t('conflict.useLocal')}
              </AlertDialogAction>
            </div>
          </>
        ) : (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('error.title')}</AlertDialogTitle>
              <AlertDialogDescription>{t('error.text')}</AlertDialogDescription>
            </AlertDialogHeader>
            <p className='rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm break-words text-destructive'>
              {error}
            </p>
            <AlertDialogFooter>
              <AlertDialogAction className='w-full sm:w-auto' onClick={dismissError}>
                {t('error.dismiss')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
