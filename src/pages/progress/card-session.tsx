import { Button } from '@local/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@local/components/ui/card';
import { useStorage } from '@local/features/storage/storage.provider';
import { CardsResult } from '@local/pages/tests/cards-result';

import { useLiveQuery } from '@tanstack/react-db';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function PageCardSession() {
  const { sessionId } = useParams({ strict: false }) as { sessionId?: string };
  const { t } = useTranslation('translation', { keyPrefix: 'progress.cardsHistory' });
  const { t: tCommon } = useTranslation('translation', { keyPrefix: 'common' });
  const { cardSessions } = useStorage();
  const { data: sessionRows } = useLiveQuery((q) => q.from({ cardSession: cardSessions }));
  const navigate = useNavigate();

  const session = (sessionRows ?? []).find((row) => row.id === sessionId);

  return (
    <div className='space-y-6'>
      <Button asChild className='-ml-2' size='sm' variant='ghost'>
        <Link to='/progress'>
          <ArrowLeft />
          {tCommon('back')}
        </Link>
      </Button>

      {session ? (
        <CardsResult
          onAgain={() => {
            if (session.status === 'completed') {
              void navigate({ search: { replay: session.id, type: 'cards' }, to: '/tests' });
              return;
            }

            void navigate({
              search: { type: 'cards', topic: session.topicIds[0], session: session.id },
              to: '/tests',
            });
          }}
          onSetup={() => void navigate({ search: { type: 'cards' }, to: '/tests' })}
          session={session}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{t('notFound')}</CardTitle>
            <CardDescription>{t('notFoundText')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link to='/progress'>{tCommon('back')}</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
