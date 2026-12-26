import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** What the hand is told: a state changed, a save went through, something is about to be removed. */
export type Haptic = 'selection' | 'success' | 'warning';

const NOTIFICATIONS = {
  success: Haptics.NotificationFeedbackType.Success,
  warning: Haptics.NotificationFeedbackType.Warning,
} as const;

/** Asks the phone for the pulse. Async, so that a phone that throws at once refuses like the others. */
async function pulse(kind: Haptic): Promise<void> {
  if (kind === 'selection') return Haptics.selectionAsync();
  return Haptics.notificationAsync(NOTIFICATIONS[kind]);
}

/**
 * A short pulse under the finger. Never at a scroll, never when a screen opens.
 * Nothing in a browser: expo-haptics would make the whole phone buzz there (`navigator.vibrate`),
 * which is not a tick. The screen does not wait for the motor.
 */
export function haptic(kind: Haptic): void {
  if (Platform.OS === 'web') return;
  pulse(kind).catch(() => {
    // A phone without a motor, or one that forbids it: the screen already says what happened.
  });
}
