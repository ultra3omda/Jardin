'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Link } from '@/i18n/routing';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { fullName, otherParticipant, roleName } from '@/lib/messaging/conversation';
import { useConversation, useThread } from '@/lib/messaging/use-thread';
import { useSchoolTerms } from '@/lib/school/use-school-terms';

import { NewMessageModal } from '../new-message-modal';
import { MessageComposer } from './message-composer';
import { MessageLog } from './message-log';

interface Props {
  conversationId: string;
}

/** What two people write to each other, and the field to answer in. */
export function ConversationThread({ conversationId }: Props): JSX.Element {
  const userId = useAuthStore((s) => s.user?.id ?? '');
  const terms = useSchoolTerms();
  const errorText = useErrorMessage();
  const conversation = useConversation(conversationId);
  const thread = useThread(conversationId);
  const other = conversation.data && otherParticipant(conversation.data, userId);
  const name = other ? fullName(other) : 'Conversation';

  return (
    <div className="flex h-[calc(100dvh-6rem)] flex-col">
      <header className="border-b bg-background px-4 py-3">
        <Link href="/messages" className="text-sm text-primary hover:underline">
          ← Conversations
        </Link>
        <h1 className="mt-1 font-display text-lg font-medium">{name}</h1>
        {other && <p className="text-xs text-muted-foreground">{roleName(other, terms)}</p>}
      </header>

      {conversation.isLoadingError ? (
        <div className="p-4">
          <ErrorRetry
            message={errorText(conversation.error)}
            onRetry={() => {
              void conversation.refetch();
              thread.refetch();
            }}
          />
        </div>
      ) : (
        <>
          <MessageLog thread={thread} otherName={name} isLoading={conversation.isPending} />
          {other?.active === false ? (
            <NobodyReads name={name} />
          ) : (
            <MessageComposer conversationId={conversationId} onSent={thread.add} />
          )}
        </>
      )}
    </div>
  );
}

/** In place of the field, when the other person has left the school. */
function NobodyReads({ name }: { name: string }): JSX.Element {
  const [isWriting, setWriting] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-background px-4 py-4">
      <p className="text-sm text-ink-700">
        {name} n&apos;est plus dans l&apos;établissement : personne ne lirait votre message.
      </p>
      <Button type="button" variant="outline" size="sm" onClick={() => setWriting(true)}>
        Écrire à quelqu&apos;un d&apos;autre
      </Button>
      {isWriting && <NewMessageModal onClose={() => setWriting(false)} />}
    </div>
  );
}
