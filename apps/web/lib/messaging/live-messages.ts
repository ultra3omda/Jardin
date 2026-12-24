'use client';

import { io, type Socket } from 'socket.io-client';

import type { Message } from '@/lib/api/messaging';
import { isSessionOver, renewSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** The browser talks to the API itself here: our own server only relays requests. */
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

/** Before connecting again when the server refuses; doubled after each refusal. */
const FIRST_DELAY = 1_000;
const LONGEST_DELAY = 60_000;

export interface MessageNews {
  conversationId: string;
  message: Message;
}

export interface ReadNews {
  conversationId: string;
  readerId: string;
  readAt: string;
}

interface LiveMessagesHandlers {
  onMessage: (news: MessageNews) => void;
  onRead?: (news: ReadNews) => void;
  /** Connected, maybe again: load what may have been missed until now. */
  onConnect?: () => void;
}

/**
 * Tells what happens in the conversations of the person signed in, as it
 * happens, until the returned function is called. It only listens: messages are
 * sent, and marked as read, with `lib/api/messaging`.
 *
 * The server hangs up when the token ends, and whenever a session of the
 * account is closed. The connection then comes back with a valid token, or not
 * at all when the session is over.
 */
export function listenToMessages({
  onMessage,
  onRead,
  onConnect,
}: LiveMessagesHandlers): () => void {
  let usedToken: string | null = null;
  let delay = FIRST_DELAY;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let isStopped = false;

  const socket: Socket = io(`${API_URL}/messaging`, {
    transports: ['websocket'],
    forceNew: true,
    auth: (send) => {
      usedToken = useAuthStore.getState().currentToken;
      send({ token: usedToken });
    },
  });
  socket.on('message:new', onMessage);
  if (onRead) socket.on('message:read', onRead);
  socket.on('connect', () => {
    delay = FIRST_DELAY;
    onConnect?.();
  });
  socket.on('disconnect', handleEnd);
  socket.on('connect_error', handleEnd);

  /** Socket.IO comes back by itself (`active`) from the failures of the network only. */
  function handleEnd(): void {
    if (!socket.active) comeBackLater();
  }

  function comeBackLater(): void {
    timer = setTimeout(() => void comeBack(), delay);
    delay = Math.min(delay * 2, LONGEST_DELAY);
  }

  async function comeBack(): Promise<void> {
    const { currentToken } = useAuthStore.getState();
    if (!currentToken) return; // signed out
    try {
      if (currentToken === usedToken) await renewSession();
    } catch (error) {
      if (!isStopped && !isSessionOver(error)) comeBackLater();
      return;
    }
    if (!isStopped) socket.connect();
  }

  return () => {
    isStopped = true;
    clearTimeout(timer);
    socket.off();
    socket.disconnect();
  };
}
