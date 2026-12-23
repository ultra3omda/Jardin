'use client';

import { apiGet, apiPost } from './http';

/**
 * Conversations between two people of a school. To hear about new messages as
 * they arrive, see `lib/messaging/live-messages.ts`.
 */
const BASE = '/api/messaging';

export interface ParticipantSummary {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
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
  participants: ParticipantSummary[];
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

export async function listConversations(token: string): Promise<{ items: Conversation[] }> {
  return apiGet(`${BASE}/conversations`, token);
}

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
): Promise<{ items: Message[]; hasMore: boolean }> {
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
