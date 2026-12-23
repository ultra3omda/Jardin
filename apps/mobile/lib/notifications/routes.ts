import type { Href, Router } from 'expo-router';

import type { UserRole } from '@/lib/auth/types';

/** Screens made for parents. The other types say all there is to say in their text. */
const PARENT_ROUTES: Record<string, Href> = {
  GRADE: '/(app)/pedagogy',
  INVOICE: '/(app)/parent/payments',
  PAYMENT_REMINDER: '/(app)/parent/payments',
  OBSERVATION: '/(app)/parent/observations',
  ACTIVITY_REPORT: '/(app)/parent/activities',
  APPOINTMENT: '/(app)/parent/appointments',
};

const MESSAGES_SECTION = '/(app)/messages/';

export const NOTIFICATIONS_ROUTE: Href = '/(app)/notifications';

/**
 * The screen a notification is about, for the list of notifications and for a
 * tapped push alike. `null`: there is none, or this app does not know the type yet.
 */
export function resolveNotificationRoute(
  type: string,
  data: Record<string, unknown> | null | undefined,
  role: UserRole | undefined,
): Href | null {
  if (type === 'MESSAGE') {
    const id = data?.conversationId;
    return typeof id === 'string' ? { pathname: '/(app)/messages/[id]', params: { id } } : null;
  }
  if (type === 'ANNOUNCEMENT') return '/(app)/messages/announcements';
  return (role === 'PARENT' && PARENT_ROUTES[type]) || null;
}

/** Puts the conversations behind a conversation, so that "back" leads to them. */
export function openNotificationRoute(router: Router, route: Href): void {
  const pathname = typeof route === 'string' ? route : route.pathname;
  router.navigate(route, { withAnchor: pathname.startsWith(MESSAGES_SECTION) });
}
