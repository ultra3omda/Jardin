'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { PAGE_TITLE_CLASS } from '@/components/ui/page-header';
import { usePageSign } from '@/components/ui/page-sign';
import { CONVERSATIONS_KEY, listConversations } from '@/lib/api/messaging';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { useLiveList } from './live-list';
import { MessagesList } from './messages-list';
import { NewMessageModal } from './new-message-modal';

interface Props {
  /** The conversation being read beside the list, if any. */
  openId?: string;
}

/** The conversations of the person signed in, and the way to start one. */
export function MessagesClient({ openId }: Props): JSX.Element {
  const t = useSchoolTexts('conversations');
  const isParent = useAuthStore((s) => s.user?.role === 'PARENT');
  const list = usePagedList(CONVERSATIONS_KEY, listConversations);
  const [isWriting, setWriting] = useState(false);
  const write = (): void => setWriting(true);
  const isReading = openId !== undefined;
  const sign = usePageSign();
  useLiveList(!isReading);
  // The page has one title: beside a conversation, it is the name of the other person.
  const Title = isReading ? 'h2' : 'h1';
  // And one filled button: « Envoyer » beside a conversation, the one of the empty list in it.
  const isMainAction = !isReading && (list.isLoading || list.total > 0);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pb-6">
        <div className="flex items-center gap-3">
          {!isReading && sign}
          <Title className={PAGE_TITLE_CLASS}>{t('title')}</Title>
        </div>
        <Button type="button" variant={isMainAction ? 'default' : 'outline'} onClick={write}>
          {t('new')}
        </Button>
        <p className="w-full text-base leading-6 text-muted-foreground">
          {t(isParent ? 'familyIntro' : 'intro')}
        </p>
      </div>
      {/* The list scrolls in its own frame: the conversation beside it stays in view. */}
      <div className="-m-1 min-h-0 flex-1 overflow-y-auto p-1">
        <MessagesList list={list} openId={openId} onWrite={write} />
      </div>
      {isWriting && <NewMessageModal onClose={() => setWriting(false)} />}
    </>
  );
}
