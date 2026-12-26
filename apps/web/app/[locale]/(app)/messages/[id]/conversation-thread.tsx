'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { BackLink } from '@/components/ui/back-link';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { fullName, otherParticipant, roleName } from '@/lib/messaging/conversation';
import { useConversation, useThread } from '@/lib/messaging/use-thread';

import { NewMessageModal } from '../new-message-modal';
import { THREAD_TITLE_ID } from '../thread-title';
import { MessageComposer } from './message-composer';
import { MessageLog } from './message-log';

interface Props {
  conversationId: string;
}

/** What two people write to each other, and the field to answer in. */
export function ConversationThread({ conversationId }: Props): JSX.Element {
  const t = useTranslations('conversations');
  const tFields = useSchoolTexts('fields');
  const userId = useAuthStore((s) => s.user?.id ?? '');
  const errorText = useErrorMessage();
  const conversation = useConversation(conversationId);
  const thread = useThread(conversationId);
  const other = conversation.data && otherParticipant(conversation.data, userId);
  const name = other ? fullName(other) : t('untitled');

  return (
    <div
      data-fills-screen
      className="flex h-full flex-col overflow-hidden rounded-lg border border-hairline bg-card"
    >
      <header className="border-b border-hairline px-4 py-3">
        {/* From 1024 pixels the list is beside the conversation: there is no way back to take. */}
        <div className="lg:hidden">
          <BackLink href="/messages" label={t('title')} />
        </div>
        <h1
          id={THREAD_TITLE_ID}
          tabIndex={-1}
          className="mt-1 w-fit rounded-sm text-lg font-semibold leading-[1.625rem] text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring lg:mt-0"
        >
          {name}
        </h1>
        {other && <p className="text-sm text-muted-foreground">{roleName(other, tFields)}</p>}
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
  const t = useTranslations('conversations');
  const [isWriting, setWriting] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline px-4 py-4">
      <p className="text-sm text-muted-foreground">{t('nobodyReads', { name })}</p>
      <Button type="button" variant="outline" onClick={() => setWriting(true)}>
        {t('writeToSomebodyElse')}
      </Button>
      {isWriting && <NewMessageModal onClose={() => setWriting(false)} />}
    </div>
  );
}
