import { apiGet, apiPost } from './http';

const BASE = '/api/notifications';

export interface AppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  data?: Record<string, unknown> | null;
  /** The page of what it is about; null when this reader has none. */
  destination: { web: string } | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsPage {
  items: AppNotification[];
  /** How many match, beyond the ones listed. */
  total: number;
  unreadCount: number;
}

export interface NotificationsQuery {
  limit: number;
  unreadOnly?: boolean;
}

export function listNotifications(
  token: string,
  { limit, unreadOnly = false }: NotificationsQuery,
): Promise<NotificationsPage> {
  return apiGet(`${BASE}?limit=${limit}&unreadOnly=${unreadOnly}`, token);
}

export async function countUnreadNotifications(token: string): Promise<number> {
  const { count } = await apiGet<{ count: number }>(`${BASE}/unread-count`, token);
  return count;
}

export function markNotificationRead(token: string, id: string): Promise<null> {
  return apiPost(`${BASE}/${encodeURIComponent(id)}/read`, token);
}

export function markAllNotificationsRead(token: string): Promise<null> {
  return apiPost(`${BASE}/read-all`, token);
}
