import { useNavigationContainerRef, useRouter, type Href } from 'expo-router';
import { useCallback } from 'react';

import { closeLeftPages, isDisplayed } from '@/lib/left-pages';

/** Sections whose first screen is the list that the others belong to. */
const WITH_A_LIST = ['/(app)/messages/', '/(app)/manage/'];
/** A conversation, or the announcements. */
const IN_MESSAGES_SECTION = /^\/\(app\)\/messages\/[\w-]+$/;
const TOOL = /^\/\(app\)\/manage\/([^?]+)/;

/** The other screens that a notification may open. */
const SCREENS: readonly Href[] = [
  '/(app)/life',
  '/(app)/manage/appointments',
  '/(app)/manage/hr?tab=contracts',
  '/(app)/manage/hr?tab=leaves',
  '/(app)/manage/my-file?tab=leaves',
  '/(app)/manage/my-file?tab=payslips',
  '/(app)/parent/activities',
  '/(app)/parent/appointments',
  '/(app)/parent/attendance',
  '/(app)/parent/discipline',
  '/(app)/parent/health',
  '/(app)/parent/observations',
  '/(app)/parent/payments',
  '/(app)/pedagogy',
];

/**
 * The part of a screen that a notification is about, when the API names the screen alone. The
 * chosen part lives in the address (`?tab=`): without it, the screen would stay on the one that
 * was chosen last. A visit to the infirmary is what leads to the health of the children.
 */
const PART_OPENED: Partial<Record<string, Href>> = {
  '/(app)/parent/health': '/(app)/parent/health?tab=infirmary',
};

export const NOTIFICATIONS_ROUTE: Href = '/(app)/notifications';

/**
 * The screen that the API gives for a notification, in the list and in a push
 * alike: it keeps the only table of them. `null` when there is none, or when it
 * was added after this version of the app, which would open an empty page.
 */
export function knownScreen(screen: unknown): Href | null {
  if (typeof screen !== 'string') return null;
  if (IN_MESSAGES_SECTION.test(screen)) return screen as Href;
  const known = SCREENS.find((route) => route === screen);
  if (!known) return null;
  return PART_OPENED[screen] ?? known;
}

/**
 * Puts the conversations behind a conversation, and the tools behind a tool: "back" leads there.
 * Whoever was in a tool when they touched the notification finds it again instead.
 */
export function useOpenNotification(): (route: Href) => void {
  const router = useRouter();
  const navigation = useNavigationContainerRef();

  return useCallback(
    (route) => {
      const pathname = typeof route === 'string' ? route : route.pathname;
      const tool = TOOL.exec(pathname)?.[1];
      if (tool && !isDisplayed(navigation, 'manage')) closeLeftPages(navigation, 'manage', tool);
      const withAnchor = WITH_A_LIST.some((section) => pathname.startsWith(section));
      router.navigate(route, { withAnchor });
    },
    [router, navigation],
  );
}
