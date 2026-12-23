'use client';

import { useState } from 'react';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

export interface FileSendingOptions<Sent> {
  /** How many more files there is room for. */
  room: number;
  send: (token: string, file: File) => Promise<Sent>;
  /** Called after each file: those already sent stay when the next one fails. */
  onSent: (sent: Sent) => void;
  /** Tells the form to wait: saved meanwhile, it would go without its files. */
  onSending: (isSending: boolean) => void;
}

export interface FileSending {
  sendAll: (files: File[]) => Promise<void>;
  isSending: boolean;
  error: unknown;
  /** Whether more files were chosen than there is room for: none was sent then. */
  isTooMany: boolean;
}

/** Sends the files chosen in a form one after the other, before the form itself is saved. */
export function useFileSending<Sent>({
  room,
  send,
  onSent,
  onSending,
}: FileSendingOptions<Sent>): FileSending {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [isSending, setSending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [isTooMany, setTooMany] = useState(false);

  async function sendAll(files: File[]) {
    setError(null);
    setTooMany(files.length > room);
    if (files.length === 0 || files.length > room) return;
    setSending(true);
    onSending(true);
    try {
      for (const file of files) onSent(await send(requireToken(accessToken), file));
    } catch (failure) {
      setError(failure);
    } finally {
      setSending(false);
      onSending(false);
    }
  }

  return { sendAll, isSending, error, isTooMany };
}
