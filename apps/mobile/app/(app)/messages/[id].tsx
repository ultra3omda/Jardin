import { useEffect } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { Button, ErrorState, Skeleton, Text } from '@klasso/ui-mobile';
import { Composer } from '@/components/messages/composer';
import { MessageThread } from '@/components/messages/message-thread';
import { NobodyReads } from '@/components/messages/nobody-reads';
import { useThreadScroll } from '@/components/messages/use-thread-scroll';
import { Coming } from '@/components/ui/coming';
import { PageAboveKeyboard } from '@/components/ui/form-screen';
import { Notice } from '@/components/ui/notice';
import { useAuthStore } from '@/lib/auth/store';
import {
  fullNameOf,
  otherParticipant,
  useConversation,
  useMarkConversationRead,
  useMessages,
  type Message,
} from '@/lib/api/messaging';
import { useScreenFocus } from '@/lib/use-screen-focus';

const NO_MESSAGES: Message[] = [];
/** A message of one line, with its time under it. */
const BUBBLE_HEIGHT = 64;

/** Conversation thread with a compose box — available to every role. */
export default function ConversationScreen() {
  const { t } = useTranslation();
  const { id: conversationId, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const meId = useAuthStore((s) => s.user?.id);
  const isOpen = useScreenFocus();
  const thread = useMessages(conversationId, isOpen);
  const messages = thread.data ?? NO_MESSAGES;
  const { ref, follow, scrollProps } = useThreadScroll(messages);
  const { data: conversation } = useConversation(conversationId);
  const other = conversation && otherParticipant(conversation, meId);
  const otherName = other ? fullNameOf(other) : (name ?? t('conversations.untitled'));
  useReadReceipt(conversationId, messages, meId, isOpen);

  return (
    <PageAboveKeyboard>
      <Stack.Screen options={{ title: otherName }} />
      <ScrollView
        ref={ref}
        {...scrollProps}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingBottom: 12 }}
      >
        {thread.isFetchNextPageError ? (
          <Notice tone="error" text={t('conversations.olderNotLoaded')} />
        ) : null}
        {thread.hasNextPage ? (
          <Button
            label={t('conversations.older')}
            variant="ghost"
            onPress={() => void thread.fetchNextPage()}
            loading={thread.isFetchingNextPage}
          />
        ) : null}
        {messages.length > 0 ? (
          <MessageThread messages={messages} meId={meId} otherName={otherName} />
        ) : thread.isError ? (
          <ErrorState
            message={t('conversations.messagesNotLoaded')}
            onRetry={() => void thread.refetch()}
          />
        ) : thread.isPending ? (
          <ThreadSkeleton />
        ) : (
          <Text tone="muted" style={{ textAlign: 'center', marginTop: 32 }}>
            {t('conversations.noMessage')}
          </Text>
        )}
      </ScrollView>
      {other?.active === false ? (
        <NobodyReads name={otherName} />
      ) : (
        <Composer conversationId={conversationId} onSend={follow} />
      )}
    </PageAboveKeyboard>
  );
}

/** Marks the conversation as read when it is displayed, then at each message received. */
function useReadReceipt(
  conversationId: string,
  messages: Message[],
  meId: string | undefined,
  isOpen: boolean,
): void {
  const { mutate: markRead } = useMarkConversationRead(conversationId);
  const lastReceivedId = [...messages].reverse().find((m) => m.senderId !== meId)?.id;
  useEffect(() => {
    if (isOpen && lastReceivedId) markRead();
  }, [isOpen, lastReceivedId, markRead]);
}

/** Three bubbles of different widths, where the messages will be. */
function ThreadSkeleton() {
  const { t } = useTranslation();
  return (
    <Coming label={t('conversations.loadingMessages')}>
      <Skeleton width="66%" height={BUBBLE_HEIGHT} shape="block" />
      <Skeleton
        width="50%"
        height={BUBBLE_HEIGHT}
        shape="block"
        style={{ alignSelf: 'flex-end' }}
      />
      <Skeleton width="60%" height={BUBBLE_HEIGHT} shape="block" />
    </Coming>
  );
}
