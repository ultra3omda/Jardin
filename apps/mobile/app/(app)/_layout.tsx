import { MOTION_MS } from '@ecole-saas/shared';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Platform, type ViewStyle } from 'react-native';

import { useReducedMotion } from '@klasso/ui-mobile';
import { FAMILY_PAGES } from '@/lib/family-pages';
import { ALL_TAB_NAMES } from '@/lib/tabs';
import { usePushNotifications } from '@/lib/notifications/use-push-notifications';
import { refetchStaleQueries } from '@/lib/query-client';
import { ScreenGate } from '@/components/auth/screen-gate';
import { SessionGate } from '@/components/auth/session-gate';
import { MobileTabBar } from '@/components/tab-bar';
import { BelowTheBar } from '@/components/ui/below-the-bar';
import { OutOfDateNotice } from '@/components/ui/out-of-date-notice';
import { pageHeader, useTabOrPageHeader } from '@/components/ui/page-header';
import { ScreenBoundary } from '@/components/ui/screen-boundary';

/** Tabs stay mounted: reload what is out of date each time one is displayed. */
const RELOAD_ON_DISPLAY = { focus: () => void refetchStaleQueries() };

/** One tab fades into the next, and nothing slides (MASTER.md § 8). */
const FADE_MS = MOTION_MS.press;
const FADE = { animation: 'timing', config: { duration: FADE_MS } } as const;

/**
 * In a browser, a page that is left stays below the one displayed, only transparent: the keyboard
 * would still walk through its buttons. It is hidden once it has faded out.
 */
const OUT_OF_REACH = {
  visibility: 'hidden',
  transitionProperty: 'visibility',
  transitionDelay: `${FADE_MS}ms`,
} as ViewStyle;

export default function AppLayout() {
  return (
    <SessionGate allow="ready">
      <AppTabs />
    </SessionGate>
  );
}

/** Mounted only for a logged-in user, so that no screen loads data without a session. */
function AppTabs() {
  const { t } = useTranslation();
  // Under « reduce animations » a fade falls to nothing.
  const isStill = useReducedMotion();
  // Register the device push token and handle incoming/ tapped notifications
  // for the authenticated session.
  usePushNotifications();
  // Somebody whose bar has no room for these finds them under « Plus »: a bar leads back. The
  // list of notifications still writes its own title.
  const profile = useTabOrPageHeader('profile', t('shell.tabs.profile'));
  const bell = {
    ...useTabOrPageHeader('notifications', t('shell.notifications')),
    headerTitle: () => null,
  };
  const headOf = (name: string) =>
    name === 'profile' ? profile : name === 'notifications' ? bell : undefined;

  // The custom <MobileTabBar /> reads the connected role and renders only its
  // tabs, so screens are registered plainly here (detail/non-role routes stay
  // routable but never appear in the bar). "Back" leads to the page that was displayed
  // before, whatever its section.
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => (
        <>
          <OutOfDateNotice />
          <MobileTabBar {...props} />
        </>
      )}
      screenListeners={RELOAD_ON_DISPLAY}
      screenLayout={({ route, children }) => (
        <ScreenBoundary screen={route.name}>
          <ScreenGate path={route.name}>
            <BelowTheBar section={route.name}>{children}</BelowTheBar>
          </ScreenGate>
        </ScreenBoundary>
      )}
      screenOptions={({ navigation }) => ({
        headerShown: false,
        animation: isStill ? 'none' : 'fade',
        transitionSpec: FADE,
        sceneStyle: Platform.OS === 'web' && !navigation.isFocused() ? OUT_OF_REACH : undefined,
      })}
    >
      {ALL_TAB_NAMES.map((name) => (
        <Tabs.Screen key={name} name={name} options={headOf(name)} />
      ))}
      <Tabs.Screen name="manage" />
      <Tabs.Screen name="bulletin/[id]" options={pageHeader(t('marks.title'))} />
      {FAMILY_PAGES.map(({ page, title }) => (
        <Tabs.Screen key={page} name={`parent/${page}`} options={pageHeader(t(title))} />
      ))}
    </Tabs>
  );
}
