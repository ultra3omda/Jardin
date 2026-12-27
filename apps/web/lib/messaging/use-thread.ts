'use client';

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import {
  CONVERSATIONS_KEY,
  conversationKey,
  getConversation,
  listMessages,
  markConversationRead,
  threadKey,
  type Message,
  type MessagePage,
} from '@/lib/api/messaging';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { usePageVisible } from '@/lib/ui/use-page-visible';

import { listenToMessages } from './live-messages';

const MESSAGES_AT_ONCE = 50;
const NO_MESSAGES: Message[] = [];

/** The latest page comes first. */
type Pages = InfiniteData<MessagePage, string | undefined>;

export interface Thread {
  /** From the oldest one loaded to the latest. */
  messages: Message[];
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  hasOlder: boolean;
  isLoadingOlder: boolean;
  isOlderMissing: boolean;
  loadOlder: () => Promise<unknown>;
  /** Shows a message without asking for the others again. */
  add: (message: Message) => Promise<void>;
}

/** With whom a conversation is. */
export function useConversation(conversationId: string) {
  const accessToken = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: conversationKey(conversationId),
    queryFn: () => getConversation(requireToken(accessToken), conversationId),
    enabled: !!accessToken,
  });
}

/**
 * What is written in a conversation, as it is written. Reading it here is enough
 * for its messages to be marked as read.
 */
export function useThread(conversationId: string): Thread {
  const accessToken = useAuthStore((s) => s.accessToken);
  const query = useInfiniteQuery({
    queryKey: threadKey(conversationId),
    queryFn: ({ pageParam: before }) =>
      listMessages(requireToken(accessToken), conversationId, { before, limit: MESSAGES_AT_ONCE }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ items, hasMore }) => (hasMore ? items[0]?.id : undefined),
    select: inReadingOrder,
    enabled: !!accessToken,
  });
  const messages = query.data ?? NO_MESSAGES;
  const add = useAddMessage(conversationId);
  useLiveMessages(conversationId, add);
  useReadReceipt(conversationId, messages);

  return {
    messages,
    isLoading: query.isPending,
    isError: query.isLoadingError,
    refetch: () => void query.refetch(),
    hasOlder: query.hasNextPage,
    isLoadingOlder: query.isFetchingNextPage,
    isOlderMissing: query.isFetchNextPageError,
    loadOlder: query.fetchNextPage,
    add,
  };
}

function inReadingOrder({ pages }: Pages): Message[] {
  return [...pages].reverse().flatMap((page) => page.items);
}

/** The same message can come twice: as the answer to its sending, and live. */
function withMessage(thread: Pages, message: Message): Pages {
  const [latest, ...older] = thread.pages;
  const isKnown = thread.pages.some(({ items }) => items.some(({ id }) => id === message.id));
  if (!latest || isKnown) return thread;
  return { ...thread, pages: [{ ...latest, items: [...latest.items, message] }, ...older] };
}

/** Kept in the cache rather than on the page: it is still there when the page is opened again. */
function useAddMessage(conversationId: string): Thread['add'] {
  const queryClient = useQueryClient();
  return useCallback(
    async (message) => {
      const queryKey = threadKey(conversationId);
      // What is being read may be from before this message, and would take it off the screen.
      const isReading = queryClient.isFetching({ queryKey }) > 0;
      if (isReading) await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<Pages>(queryKey, (thread) => thread && withMessage(thread, message));
      if (isReading) await queryClient.invalidateQueries({ queryKey });
    },
    [conversationId, queryClient],
  );
}

function useLiveMessages(conversationId: string, add: Thread['add']): void {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  useEffect(() => {
    if (!userId) return undefined;
    return listenToMessages({
      onMessage: (news) => {
        if (news.conversationId === conversationId) void add(news.message);
        void queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
      },
      // The other person has read: what was « sent » is read again, to be said « seen ».
      onRead: (news) => {
        if (news.conversationId !== conversationId || news.readerId === userId) return;
        void queryClient.invalidateQueries({ queryKey: threadKey(conversationId) });
      },
      onConnect: () => void queryClient.invalidateQueries({ queryKey: threadKey(conversationId) }),
    });
  }, [add, conversationId, queryClient, userId]);
}

/**
 * Once when the conversation is opened, then at each message received. In a tab left behind,
 * nobody reads: they wait until it is looked at.
 */
function useReadReceipt(conversationId: string, messages: Message[]): void {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const userId = useAuthStore((s) => s.user?.id);
  // A failure is left alone: the messages stay unread, and are marked the next time.
  const { mutate: markRead } = useMutation({
    mutationFn: () => markConversationRead(requireToken(accessToken), conversationId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY }),
  });
  const lastReceived = messages.filter(({ senderId }) => senderId !== userId).at(-1);
  const unreadId = lastReceived?.readAt ? undefined : lastReceived?.id;
  const isVisible = usePageVisible();
  useEffect(() => {
    if (unreadId && isVisible) markRead();
  }, [unreadId, isVisible, markRead]);
}
