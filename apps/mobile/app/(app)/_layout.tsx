import { Tabs } from 'expo-router';

import { ALL_TAB_NAMES, NON_TAB_ROUTES } from '@/lib/tabs';
import { usePushNotifications } from '@/lib/notifications/use-push-notifications';
import { refetchStaleQueries } from '@/lib/query-client';
import { SessionGate } from '@/components/auth/session-gate';
import { MobileTabBar } from '@/components/tab-bar';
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
  // Register the device push token and handle incoming/ tapped notifications
  // for the authenticated session.
  usePushNotifications();

  // The custom <MobileTabBar /> reads the connected role and renders only its
  // tabs, so screens are registered plainly here (detail/non-role routes stay
  // routable but never appear in the bar).
  return (
    <Tabs
      tabBar={(props) => <MobileTabBar {...props} />}
      screenListeners={RELOAD_ON_DISPLAY}
      screenLayout={({ children }) => <ScreenBoundary>{children}</ScreenBoundary>}
      screenOptions={{ headerShown: false, animation: 'shift' }}
    >
      {[...ALL_TAB_NAMES, ...NON_TAB_ROUTES].map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}
