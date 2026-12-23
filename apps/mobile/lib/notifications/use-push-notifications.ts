import { useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { MESSAGING_KEYS } from '@/lib/api/messaging';
import { NOTIFICATIONS_KEYS } from '@/lib/api/notifications';
import { useAuthStore } from '@/lib/auth/store';
import { reportError } from '@/lib/log';
import { registerForPushNotificationsAsync, savePushTokenToServer } from './push';
import { NOTIFICATIONS_ROUTE, openNotificationRoute, resolveNotificationRoute } from './routes';

/** The browser build receives no push, and expo-notifications has no tap to report there. */
const hasPush = () => Platform.OS !== 'web';

/**
 * Wires Expo push notifications for the authenticated session:
 *  1. registers this device's push token with the backend once logged in,
 *  2. refreshes what is on screen when a push arrives in the foreground,
 *  3. opens the relevant screen when the user taps a notification.
 *
 * Mounted from the authenticated `(app)` layout, so it only runs for logged-in
 * users and is torn down on logout.
 */
export function usePushNotifications(): void {
  useDeviceRegistration();
  useReceivedPush();
  useTappedPush();
}

/**
 * Asks for the permission once per login. Then, each time the app comes back,
 * tries again as long as the device is not registered: the network may be back,
 * or the alerts allowed in the settings of the phone.
 */
function useDeviceRegistration(): void {
  const userId = useAuthStore((s) => s.user?.id);

  useEffect(() => {
    if (!hasPush() || !userId) return;
    let isMounted = true;
    let state: 'missing' | 'pending' | 'registered' = 'missing';

    async function register(mayAsk: boolean) {
      if (state !== 'missing') return;
      state = 'pending';
      try {
        const token = await registerForPushNotificationsAsync({ mayAsk });
        if (token && isMounted) await savePushTokenToServer(token);
        state = token ? 'registered' : 'missing';
      } catch (error) {
        state = 'missing';
        reportError('push registration', error);
      }
    }

    void register(true);
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'active') void register(false);
    });
    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, [userId]);
}

/** Received while the app is open: the badge, the list and the open conversation follow. */
function useReceivedPush(): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!hasPush()) return;
    const subscription = Notifications.addNotificationReceivedListener(({ request }) => {
      const { conversationId } = request.content.data ?? {};
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_KEYS.all });
      if (typeof conversationId !== 'string') return;
      void queryClient.invalidateQueries({ queryKey: MESSAGING_KEYS.conversations() });
      void queryClient.invalidateQueries({ queryKey: MESSAGING_KEYS.messages(conversationId) });
    });
    return () => subscription.remove();
  }, [queryClient]);
}

/** Opens what a tapped notification is about, whether the app was running or not. */
function useTappedPush(): void {
  const role = useAuthStore((s) => s.user?.role);
  const router = useRouter();

  useEffect(() => {
    if (!hasPush()) return;

    function open({ notification }: Notifications.NotificationResponse) {
      // Otherwise the next login would open it again.
      Notifications.clearLastNotificationResponse();
      const { data } = notification.request.content;
      const route = resolveNotificationRoute(String(data?.type), data, role);
      openNotificationRoute(router, route ?? NOTIFICATIONS_ROUTE);
    }

    // The tap that starts the app happens before anything here can listen to it.
    const startedBy = Notifications.getLastNotificationResponse();
    if (startedBy) open(startedBy);
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [role, router]);
}
