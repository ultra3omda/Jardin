'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { MessagesList } from './messages-list';
import { NewMessageModal } from './new-message-modal';

/** The conversations of the person signed in, and the way to start one. */
export function MessagesClient(): JSX.Element {
  const isParent = useAuthStore((s) => s.user?.role === 'PARENT');
  const [isWriting, setWriting] = useState(false);
  const write = (): void => setWriting(true);

  return (
    <div className="container mx-auto max-w-4xl space-y-8 px-4 py-8">
      <PageHeader
        title="Messages"
        description={
          isParent
            ? 'Vos échanges avec la direction et les enseignants de vos enfants.'
            : "Vos échanges avec les familles et l'équipe."
        }
        actions={
          <Button type="button" variant="accent" onClick={write}>
            Nouveau message
          </Button>
        }
      />
      <MessagesList onWrite={write} />
      {isWriting && <NewMessageModal onClose={() => setWriting(false)} />}
    </div>
  );
}
