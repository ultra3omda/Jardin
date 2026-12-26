import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { semantic } from '@klasso/ui-mobile';
import { fetchApi } from '@/lib/api/client';
import { forgetPushesLeft, hasPushesLeft, rememberPushesLeft } from '@/lib/auth/secure-storage';
import i18n from '@/lib/i18n';

/**
 * Foreground display behaviour. Without an explicit handler, notifications that
 * arrive while the app is open are delivered silently (no banner / sound).
 * expo-notifications 0.30+ replaced the single `shouldShowAlert` flag with the
 * granular `shouldShowBanner` / `shouldShowList` pair.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/** Android requires an explicit channel for heads-up notifications. */
const ANDROID_CHANNEL_ID = 'default';

/** The coral of the logo, for the notification light of Android. */
const ACCENT_COLOR = semantic.spark;

/**
 * Resolve the EAS projectId required by `getExpoPushTokenAsync` since SDK 49.
 * It lives under `extra.eas.projectId` (app.json) and is surfaced at runtime
 * via expo-constants — with a fallback to `easConfig` for some build types.
 */
function resolveProjectId(): string | undefined {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    (Constants as { easConfig?: { projectId?: string } }).easConfig?.projectId
  );
}

/**
 * Resolve this device's Expo push token, after asking for the permission if
 * `mayAsk`.
 *
 * Returns `null` when:
 *  - running in a browser (web push is not configured) or on a
 *    simulator/emulator (remote push tokens require a real device),
 *  - the notification permission is not granted,
 *  - the EAS projectId is missing (e.g. Expo Go without project config).
 *
 * Throws when a token should exist and cannot be issued, e.g. on an Android
 * build made without the Firebase configuration.
 */
export async function registerForPushNotificationsAsync({
  mayAsk,
}: {
  mayAsk: boolean;
}): Promise<string | null> {
  if (Platform.OS === 'web' || !Device.isDevice) {
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      // Its name in the settings of the phone; given again, it changes there too.
      name: i18n.t('shell.notifications'),
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: ACCENT_COLOR,
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  let status = existing.status;
  if (status !== 'granted' && mayAsk) {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }
  if (status !== 'granted') {
    return null;
  }

  const projectId = resolveProjectId();
  if (!projectId) {
    return null;
  }

  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}

/** Persist the device push token on the backend (`PUT /api/users/me/push-token`). */
export async function savePushTokenToServer(token: string): Promise<void> {
  await fetchApi<void>('/api/users/me/push-token', {
    method: 'PUT',
    body: JSON.stringify({ token }),
  });
}

/**
 * Remove the device push token on the backend (`DELETE /api/users/me/push-token`), and say
 * whether it is gone. Best-effort: logout must succeed even if this network call fails.
 *
 * Nothing to do on the web build: it registers no token, and the API keeps one
 * per user, so the call would silence that person's phone.
 */
export async function deletePushTokenFromServer(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  try {
    await fetchApi<void>('/api/users/me/push-token', { method: 'DELETE' });
    return true;
  } catch {
    return false;
  }
}

/**
 * When the API could not be told, the phone gives up its address: whoever holds it next must not
 * read what is still sent there. Android needs the network for that too, so it is remembered
 * until it works.
 */
export async function giveUpPushes(): Promise<void> {
  await rememberPushesLeft();
  await Notifications.unregisterForNotificationsAsync();
  await forgetPushesLeft();
}

/** Tries again what the last logout could not do. */
export async function giveUpPushesLeft(): Promise<void> {
  if (Platform.OS !== 'web' && (await hasPushesLeft())) await giveUpPushes();
}
