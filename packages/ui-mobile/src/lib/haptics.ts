import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** What the hand is told: a state changed, a save went through, something is about to be removed. */
export type Haptic = 'selection' | 'success' | 'warning';

/**
 * « Réussite » and « avertissement » of MASTER.md § 8 are the two notifications of that name. An
 * iPhone has a pattern of its own for each; Android plays two short beats, 180 ms in all for
 * `success` and 220 ms for `warning`. `impactAsync(Light)` would be shorter, but since Android 8
 * it is the very wave of a selection there: a save would feel like a mere choice.
 */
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
 * Tells the hand: a tick when a state changes, a longer pattern when something is saved or about
 * to be removed. Never at a scroll, never when a screen opens. Nothing in a browser: expo-haptics
 * would make the whole phone buzz there (`navigator.vibrate`). The screen does not wait for the
 * motor.
 */
export function haptic(kind: Haptic): void {
  if (Platform.OS === 'web') return;
  pulse(kind).catch(() => {
    // A phone without a motor, or one that forbids it: the screen already says what happened.
  });
}
