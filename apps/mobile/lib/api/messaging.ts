import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import { fetchApi } from './client';

/**
 * Messagerie 1:1 (tous les rôles). Aligné sur
 * apps/api/src/messaging/messaging.controller.ts :
 *  - GET  /messaging/conversations                  → { items }
 *  - GET  /messaging/conversations/:id/messages     → { items, hasMore }
 *      (les 50 derniers, du plus ancien au plus récent ; ?before=<id> pour les précédents)
 *  - POST /messaging/messages { conversationId, body }
 *  - POST /messaging/conversations { recipientUserId }
 *  - POST /messaging/conversations/:id/read
 */

export interface Participant {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  readAt?: string | null;
}

export interface Conversation {
  id: string;
  createdAt: string;
  updatedAt: string;
  participants: Participant[];
  lastMessage?: { id: string; body: string; senderId: string; createdAt: string };
  unreadCount: number;
}

export interface ConversationsResponse {
  items: Conversation[];
}

export interface MessagesResponse {
  items: Message[];
  hasMore: boolean;
}

export interface Contact {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}

export const MESSAGING_KEYS = {
  all: ['messaging'] as const,
  conversations: () => ['conversations'] as const,
  messages: (id: string) => ['conversation-messages', id] as const,
  contacts: () => ['messaging-contacts'] as const,
} as const;

/** The app has no live connection: an open conversation asks for news at this pace. */
const OPEN_THREAD_REFRESH_MS = 20_000;

const CONVERSATIONS_STALE_MS = 15_000;

/** The person on the other side of a 1:1 conversation. */
export function otherParticipant(
  conversation: Conversation,
  meId: string | undefined,
): Participant | undefined {
  const { participants } = conversation;
  return participants.find((p) => p.userId !== meId) ?? participants[0];
}

/** Users the current user may start a conversation with (role-scoped server-side). */
export function useContacts() {
  return useQuery({
    queryKey: MESSAGING_KEYS.contacts(),
    queryFn: () => fetchApi<{ items: Contact[] }>('/api/messaging/contacts'),
  });
}

/** Fetch all conversations for the current user, whenever `isOpen` becomes true. */
export function useConversations(isOpen = true) {
  return useQuery({
    queryKey: MESSAGING_KEYS.conversations(),
    queryFn: () => fetchApi<ConversationsResponse>('/api/messaging/conversations'),
    enabled: isOpen,
    staleTime: CONVERSATIONS_STALE_MS,
  });
}

function inReadingOrder({ pages }: InfiniteData<MessagesResponse>): Message[] {
  return [...pages].reverse().flatMap((page) => page.items);
}

/**
 * The messages of a conversation, oldest first; `fetchNextPage` adds the ones
 * before. Kept fresh while `isOpen`, silent when another screen is displayed.
 */
export function useMessages(conversationId: string, isOpen: boolean) {
  return useInfiniteQuery({
    queryKey: MESSAGING_KEYS.messages(conversationId),
    queryFn: ({ pageParam }) => {
      const before = pageParam ? `?before=${pageParam}` : '';
      return fetchApi<MessagesResponse>(
        `/api/messaging/conversations/${conversationId}/messages${before}`,
      );
    },
    initialPageParam: null as string | null,
    getNextPageParam: ({ items, hasMore }) => (hasMore ? items[0]?.id : null),
    select: inReadingOrder,
    enabled: !!conversationId && isOpen,
    staleTime: 0,
    refetchInterval: OPEN_THREAD_REFRESH_MS,
  });
}

/** Send a message to an existing conversation. */
export function useSendMessage(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      fetchApi<Message>('/api/messaging/messages', {
        method: 'POST',
        body: JSON.stringify({ conversationId, body }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: MESSAGING_KEYS.conversations() });
      // Awaited: the message is on screen when the sending ends.
      return qc.invalidateQueries({ queryKey: MESSAGING_KEYS.messages(conversationId) });
    },
  });
}

/** Open (or get) a 1:1 conversation with a recipient. */
export function openConversation(recipientUserId: string): Promise<Conversation> {
  return fetchApi<Conversation>('/api/messaging/conversations', {
    method: 'POST',
    body: JSON.stringify({ recipientUserId }),
  });
}

/** Mark all messages in a conversation as read, then refresh the unread counters. */
export function useMarkConversationRead(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      fetchApi<null>(`/api/messaging/conversations/${conversationId}/read`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: MESSAGING_KEYS.conversations() }),
  });
}
