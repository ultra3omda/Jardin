'use client';

import type { UserRole } from '@/lib/auth/types';

import { apiGet, apiPost } from './http';
import { pagePath, type PageRequest } from './list-page';

/**
 * Conversations between two people of a school. To hear about new messages as
 * they arrive, see `lib/messaging/live-messages.ts`.
 */
const BASE = '/api/messaging';

/** First part of the query keys of the conversations. */
const MESSAGING = 'messaging';
/** The list of conversations, its messages just written or read included. */
export const CONVERSATIONS_KEY = [MESSAGING, 'conversations'] as const;
export const CONTACTS_KEY = [MESSAGING, 'contacts'] as const;
export const conversationKey = (id: string) => [MESSAGING, 'conversation', id] as const;
export const threadKey = (id: string) => [MESSAGING, 'thread', id] as const;

export interface Participant {
  userId: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  /** False once they have left the school: nobody would read them. */
  active: boolean;
}

/** Somebody the person signed in may write to. */
export interface Contact extends Omit<Participant, 'active'> {
  /** Who they are to the reader: the children of a parent, the classes of a teacher. */
  about: string[];
}

export interface MessagePreview {
  id: string;
  body: string;
  senderId: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  createdAt: string;
  updatedAt: string;
  participants: Participant[];
  lastMessage?: MessagePreview;
  unreadCount: number;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
  readAt?: string | null;
}

/** The messages of a conversation, in the order of time: the latest ones, or those before. */
export interface MessagePage {
  items: Message[];
  hasMore: boolean;
}

export async function listConversations(
  token: string,
  request: PageRequest,
): Promise<{ items: Conversation[]; total: number }> {
  return apiGet(pagePath(`${BASE}/conversations`, request), token);
}

export async function getConversation(token: string, id: string): Promise<Conversation> {
  return apiGet(`${BASE}/conversations/${id}`, token);
}

/** Searched by their name, or by the one of their child. */
export async function listContacts(
  token: string,
  request: PageRequest,
): Promise<{ items: Contact[]; total: number }> {
  return apiGet(pagePath(`${BASE}/contacts`, request), token);
}

/** A new conversation with somebody, or the one they already have. */
export async function openConversation(
  token: string,
  recipientUserId: string,
): Promise<Conversation> {
  return apiPost(`${BASE}/conversations`, token, { recipientUserId });
}

export async function listMessages(
  token: string,
  conversationId: string,
  query: { before?: string; limit?: number } = {},
): Promise<MessagePage> {
  const sp = new URLSearchParams();
  if (query.before) sp.set('before', query.before);
  if (query.limit) sp.set('limit', String(query.limit));
  const qs = sp.toString();
  const url = `${BASE}/conversations/${conversationId}/messages${qs ? `?${qs}` : ''}`;
  return apiGet(url, token);
}

export async function sendMessage(
  token: string,
  conversationId: string,
  body: string,
): Promise<Message> {
  return apiPost(`${BASE}/messages`, token, { conversationId, body });
}

export async function markConversationRead(token: string, conversationId: string): Promise<void> {
  return apiPost(`${BASE}/conversations/${conversationId}/read`, token);
}
