import { useInfiniteQuery, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { fetchApi } from './client';
import { LIVE_DATA_STALE_MS } from './live-data';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  /** The screen of what it is about; none when this app has nothing on it. */
  destination: { mobile: string } | null;
}

export interface NotificationsResponse {
  items: AppNotification[];
  total: number;
}

export interface UnreadCountResponse {
  count: number;
}

// ---------------------------------------------------------------------------
// Query keys
// ---------------------------------------------------------------------------

export const NOTIFICATIONS_KEYS = {
  all: ['notifications'] as const,
  list: () => ['notifications', 'list'] as const,
  unreadCount: () => ['notifications', 'unread-count'] as const,
} as const;

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

const PAGE_SIZE = 30;

const UNREAD_COUNT_REFRESH_MS = 30_000;

/** A notification received between two pages pushes the last one of a page onto the next. */
function withoutDuplicates(notifications: AppNotification[]): AppNotification[] {
  return [...new Map(notifications.map((n) => [n.id, n])).values()];
}

/** The notifications of the user, read or not, latest first; `fetchNextPage` adds older ones. */
export function useNotifications() {
  return useInfiniteQuery({
    queryKey: NOTIFICATIONS_KEYS.list(),
    queryFn: ({ pageParam }) =>
      fetchApi<NotificationsResponse>(`/api/notifications?page=${pageParam}&limit=${PAGE_SIZE}`),
    initialPageParam: 1,
    getNextPageParam: ({ total }, pages) =>
      pages.length * PAGE_SIZE < total ? pages.length + 1 : null,
    select: ({ pages }) => withoutDuplicates(pages.flatMap((page) => page.items)),
    staleTime: LIVE_DATA_STALE_MS,
  });
}

/** Number shown on the tab bar. When it grows, the list is out of date too. */
export function useUnreadCount() {
  const qc = useQueryClient();
  return useQuery({
    queryKey: NOTIFICATIONS_KEYS.unreadCount(),
    queryFn: async () => {
      const known = qc.getQueryData<UnreadCountResponse>(NOTIFICATIONS_KEYS.unreadCount());
      const latest = await fetchApi<UnreadCountResponse>('/api/notifications/unread-count');
      if (known && latest.count > known.count) {
        void qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEYS.list() });
      }
      return latest;
    },
    refetchInterval: UNREAD_COUNT_REFRESH_MS,
    meta: { isBackground: true },
  });
}

/**
 * Mark a single notification as read.
 */
export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (notificationId: string) =>
      fetchApi<void>(`/api/notifications/${notificationId}/read`, {
        method: 'POST',
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEYS.all });
    },
  });
}

/**
 * Mark all notifications as read in one request.
 */
export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      fetchApi<void>('/api/notifications/read-all', { method: 'POST' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: NOTIFICATIONS_KEYS.all });
    },
  });
}
