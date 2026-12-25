import { whose } from '@ecole-saas/shared';
import {
  useInfiniteQuery,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';

import type { UserRole } from '@/lib/auth/types';
import i18n from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';
import { fetchApi } from './client';
import { usePagedList, type PagedList } from './use-paged-list';

/**
 * Messagerie 1:1 (tous les rôles). Aligné sur
 * apps/api/src/messaging/messaging.controller.ts :
 *  - GET  /messaging/contacts?search=               → { items, total }
 *  - GET  /messaging/conversations                  → { items, total }
 *  - GET  /messaging/conversations/:id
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
  role: UserRole;
  /** False once they have left the school: nobody would read them. */
  active: boolean;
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

/** Somebody the person signed in may write to. */
export interface Contact extends Omit<Participant, 'active'> {
  id: string;
  /** Who they are to the reader: the children of a parent, the classes of a teacher. */
  about: string[];
}

export const MESSAGING_KEYS = {
  all: ['messaging'] as const,
  conversations: () => ['conversations'] as const,
  conversation: (id: string) => ['conversation', id] as const,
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

export function fullNameOf({
  firstName,
  lastName,
}: Pick<Participant, 'firstName' | 'lastName'>): string {
  return `${firstName} ${lastName}`.trim();
}

/** What somebody does at the school. */
export function roleLabel(role: UserRole | null): string {
  return role ? i18n.t(`profile.roles.${role}`) : '';
}

/** What tells namesakes apart: "Parent de Lina Ben Ali", "Enseignant, CP-A", "Direction". */
export function describeContact({ role, about }: Contact): string {
  if (role === 'PARENT' && about.length > 0) {
    return i18n.t('conversations.parentOf', whose(listOf(about)));
  }
  return listOf([roleLabel(role), ...about]);
}

/** The people one may write to, searched by their name or by the one of their child. */
export function useContacts(): PagedList<Contact> {
  return usePagedList<Contact>(MESSAGING_KEYS.contacts(), '/api/messaging/contacts');
}

/** With whom a conversation is: a notification only knows its identifier. */
export function useConversation(conversationId: string) {
  return useQuery({
    queryKey: MESSAGING_KEYS.conversation(conversationId),
    queryFn: () => fetchApi<Conversation>(`/api/messaging/conversations/${conversationId}`),
    enabled: !!conversationId,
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

/**
 * Send a message to an existing conversation. `onSent` is told even when the person has left the
 * conversation before the answer; back there, they find it on its way or refused, not to be sent
 * a second time.
 */
export function useSendMessage(conversationId: string, onSent: (body: string) => void) {
  const qc = useQueryClient();
  const mutationKey = [...MESSAGING_KEYS.messages(conversationId), 'send'];
  const last = useMutationState({ filters: { mutationKey } }).at(-1);
  const { mutate } = useMutation({
    mutationKey,
    mutationFn: (body: string) =>
      fetchApi<Message>('/api/messaging/messages', {
        method: 'POST',
        body: JSON.stringify({ conversationId, body }),
      }),
    onSuccess: async (_, body) => {
      void qc.invalidateQueries({ queryKey: MESSAGING_KEYS.conversations() });
      // Awaited: the message is on screen when the sending ends.
      await qc.invalidateQueries({ queryKey: MESSAGING_KEYS.messages(conversationId) });
      onSent(body);
    },
  });
  return { send: mutate, isSending: last?.status === 'pending', error: last?.error ?? null };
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
