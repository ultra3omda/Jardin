'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { CONVERSATIONS_KEY } from '@/lib/api/messaging';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { listenToMessages } from '@/lib/messaging/live-messages';

/**
 * Keeps the list of conversations up to date while no conversation is open: a message that
 * arrives is counted at once, and what was missed is asked for when the connection comes back.
 *
 * Beside an open conversation it listens to nothing (`isOn` is false): the conversation has its
 * own connection (`useThread`), which already refreshes the list. There is never a second one.
 */
export function useLiveList(isOn: boolean): void {
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  useEffect(() => {
    if (!isOn || !userId) return undefined;
    const refresh = (): void => void queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY });
    return listenToMessages({ onMessage: refresh, onConnect: refresh });
  }, [isOn, queryClient, userId]);
}
