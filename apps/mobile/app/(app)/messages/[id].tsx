import { useEffect } from 'react';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';

import { Button, ErrorState, Skeleton, colors } from '@klasso/ui-mobile';
import { Composer } from '@/components/messages/composer';
import { MessageThread } from '@/components/messages/message-thread';
import { NobodyReads } from '@/components/messages/nobody-reads';
import { useThreadScroll } from '@/components/messages/use-thread-scroll';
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
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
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
          <Text style={{ color: colors.ink[500], textAlign: 'center', marginTop: 32 }}>
            {t('conversations.noMessage')}
          </Text>
        )}
      </ScrollView>
      {other?.active === false ? (
        <NobodyReads name={otherName} />
      ) : (
        <Composer conversationId={conversationId} onSend={follow} />
      )}
    </KeyboardAvoidingView>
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

function ThreadSkeleton() {
  const { t } = useTranslation();
  return (
    <View
      style={{ gap: 8, marginTop: 8 }}
      accessibilityRole="progressbar"
      accessibilityLabel={t('conversations.loadingMessages')}
    >
      <Skeleton width="66%" height={40} radius={16} />
      <Skeleton width="50%" height={40} radius={16} style={{ alignSelf: 'flex-end' }} />
      <Skeleton width="60%" height={40} radius={16} />
    </View>
  );
}
