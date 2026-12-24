import type { Href, Router } from 'expo-router';

/** Sections whose first screen is the list that the others belong to. */
const WITH_A_LIST = ['/(app)/messages/', '/(app)/manage/'];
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

/** Puts the conversations behind a conversation, and the tools behind a tool: "back" leads there. */
export function openNotificationRoute(router: Router, route: Href): void {
  const pathname = typeof route === 'string' ? route : route.pathname;
  const withAnchor = WITH_A_LIST.some((section) => pathname.startsWith(section));
  router.navigate(route, { withAnchor });
}
