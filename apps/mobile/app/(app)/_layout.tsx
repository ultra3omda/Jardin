import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { FAMILY_PAGES } from '@/lib/family-pages';
import { ALL_TAB_NAMES } from '@/lib/tabs';
import { usePushNotifications } from '@/lib/notifications/use-push-notifications';
import { refetchStaleQueries } from '@/lib/query-client';
import { SessionGate } from '@/components/auth/session-gate';
import { MobileTabBar } from '@/components/tab-bar';
import { pageHeader } from '@/components/ui/page-header';
import { ScreenBoundary } from '@/components/ui/screen-boundary';

/** Tabs stay mounted: reload what is out of date each time one is displayed. */
const RELOAD_ON_DISPLAY = { focus: () => void refetchStaleQueries() };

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
  // Register the device push token and handle incoming/ tapped notifications
  // for the authenticated session.
  usePushNotifications();

  // The custom <MobileTabBar /> reads the connected role and renders only its
  // tabs, so screens are registered plainly here (detail/non-role routes stay
  // routable but never appear in the bar). "Back" leads to the page that was displayed
  // before, whatever its section.
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <MobileTabBar {...props} />}
      screenListeners={RELOAD_ON_DISPLAY}
      screenLayout={({ children }) => <ScreenBoundary>{children}</ScreenBoundary>}
      screenOptions={{ headerShown: false, animation: 'shift' }}
    >
      {ALL_TAB_NAMES.map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
      <Tabs.Screen name="bulletin" />
      {/* The tools are always found at their list, not at the last one that was used. */}
      <Tabs.Screen name="manage" options={{ popToTopOnBlur: true }} />
      {FAMILY_PAGES.map(({ page, title }) => (
        <Tabs.Screen key={page} name={`parent/${page}`} options={pageHeader(t(title))} />
      ))}
    </Tabs>
  );
}
