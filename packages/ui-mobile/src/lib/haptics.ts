import { Platform, Vibration } from 'react-native';

/** What the hand is told: a state changed, a save went through, something is about to be removed. */
export type Haptic = 'selection' | 'success' | 'warning';

/** Milliseconds of each pulse: short enough to be a tick, not a ring. */
const PULSE_MS: Record<Haptic, number> = { selection: 10, success: 20, warning: 40 };

/**
 * A short pulse under the finger. Never at a scroll, never when a screen opens.
 * expo-haptics will replace this body: until then Android alone answers, since the `Vibration`
 * of an iPhone lasts half a second, far too long for a tick.
 */
export function haptic(kind: Haptic): void {
  if (Platform.OS !== 'android') return;
  try {
    Vibration.vibrate(PULSE_MS[kind]);
  } catch {
    // A phone without a motor, or one that forbids it: the screen already says what happened.
  }
}
