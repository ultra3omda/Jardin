import type { Href, Router } from 'expo-router';

const MESSAGES_SECTION = '/(app)/messages/';
/** A conversation, or the announcements. */
const IN_MESSAGES_SECTION = /^\/\(app\)\/messages\/[\w-]+$/;

/** The other screens that a notification may open. */
const SCREENS: readonly Href[] = [
  '/(app)/life',
  '/(app)/manage/appointments',
  '/(app)/manage/hr?tab=leaves',
  '/(app)/manage/my-file?tab=leaves',
  '/(app)/parent/activities',
  '/(app)/parent/appointments',
  '/(app)/parent/attendance',
  '/(app)/parent/discipline',
  '/(app)/parent/health',
  '/(app)/parent/observations',
  '/(app)/parent/payments',
  '/(app)/pedagogy',
];

export const NOTIFICATIONS_ROUTE: Href = '/(app)/notifications';

/**
 * The screen that the API gives for a notification, in the list and in a push
 * alike: it keeps the only table of them. `null` when there is none, or when it
 * was added after this version of the app, which would open an empty page.
 */
export function knownScreen(screen: unknown): Href | null {
  if (typeof screen !== 'string') return null;
  if (IN_MESSAGES_SECTION.test(screen)) return screen as Href;
  return SCREENS.find((known) => known === screen) ?? null;
}

/** Puts the conversations behind a conversation, so that "back" leads to them. */
export function openNotificationRoute(router: Router, route: Href): void {
  const pathname = typeof route === 'string' ? route : route.pathname;
  router.navigate(route, { withAnchor: pathname.startsWith(MESSAGES_SECTION) });
}
