'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { MessagesList } from './messages-list';
import { NewMessageModal } from './new-message-modal';

/** The conversations of the person signed in, and the way to start one. */
export function MessagesClient(): JSX.Element {
  const t = useSchoolTexts('conversations');
  const isParent = useAuthStore((s) => s.user?.role === 'PARENT');
  const [isWriting, setWriting] = useState(false);
  const write = (): void => setWriting(true);

  return (
    <div className="container mx-auto max-w-4xl space-y-8 px-4 py-8">
      <PageHeader
        title={t('title')}
        description={t(isParent ? 'familyIntro' : 'intro')}
        actions={
          <Button type="button" variant="accent" onClick={write}>
            {t('new')}
          </Button>
        }
      />
      <MessagesList onWrite={write} />
      {isWriting && <NewMessageModal onClose={() => setWriting(false)} />}
    </div>
  );
}
