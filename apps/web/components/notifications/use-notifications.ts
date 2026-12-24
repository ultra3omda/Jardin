'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { usePathname } from '@/i18n/routing';
import {
  countUnreadNotifications,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
  type NotificationsPage,
  type NotificationsQuery,
} from '@/lib/api/notifications';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

const REFRESH_MS = 120_000;

/** The bell and the page start their keys with it: what one of them reads is read in the other. */
const NOTIFICATIONS = ['notifications'] as const;
const LISTS = [...NOTIFICATIONS, 'list'] as const;

/** Asked again every two minutes while the tab is in front, and on coming back to it. */
export function useUnreadNotifications(): number {
  const token = useAuthStore((s) => s.accessToken);
  const { data = 0 } = useQuery({
    queryKey: [...NOTIFICATIONS, 'unread'],
    queryFn: () => countUnreadNotifications(token as string),
    enabled: Boolean(token),
    refetchInterval: REFRESH_MS,
    meta: { isBackground: true },
  });
  return data;
}

export function useNotifications(query: NotificationsQuery) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: [...LISTS, query],
    queryFn: () => listNotifications(token as string, query),
    enabled: Boolean(token),
    // « Charger plus » adds to the list instead of emptying it first.
    placeholderData: keepPreviousData,
  });
}

const EVERY_ONE = Symbol('every notification');

/** Shown as read at once, and given back if the server refuses. */
export function useMarkAsRead() {
  const token = useAuthStore((s) => s.accessToken) as string;
  const client = useQueryClient();
  const errorMessage = useErrorMessage();
  const toast = useToast();

  const { mutate } = useMutation({
    mutationFn: (which: string | typeof EVERY_ONE) =>
      which === EVERY_ONE ? markAllNotificationsRead(token) : markNotificationRead(token, which),
    onMutate: async (which) => {
      await client.cancelQueries({ queryKey: NOTIFICATIONS });
      client.setQueriesData<NotificationsPage>({ queryKey: LISTS }, (page) =>
        page ? withRead(page, (id) => which === EVERY_ONE || id === which) : page,
      );
    },
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => client.invalidateQueries({ queryKey: NOTIFICATIONS }),
  });

  return { markRead: (id: string) => mutate(id), markAllRead: () => mutate(EVERY_ONE) };
}

/** What choosing a notification does, besides leading to its page. */
export function useOpenNotification(): (notification: AppNotification) => void {
  const { markRead } = useMarkAsRead();
  const client = useQueryClient();
  const pathname = usePathname();
  return ({ id, readAt, destination }) => {
    if (!readAt) markRead(id);
    // Already on that page, whichever tab it asks for: it would go on showing what it knew before.
    const [page] = destination?.web.split('?') ?? [];
    if (page === pathname) void client.invalidateQueries();
  };
}

function withRead(page: NotificationsPage, isRead: (id: string) => boolean): NotificationsPage {
  const readAt = new Date().toISOString();
  return {
    ...page,
    items: page.items.map((item) => (isRead(item.id) && !item.readAt ? { ...item, readAt } : item)),
  };
}
