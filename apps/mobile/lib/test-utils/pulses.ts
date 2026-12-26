/** What the hand is told: a test reads here the pulses a screen asked the phone for. */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** The phones that have a motor for a tick. A browser has none that Klasso uses. */
type Phone = 'ios' | 'android';

/**
 * A phone whose motor has not run yet. Each pulse asked afterwards is added to the list given
 * back, in order, by the name the design system gives it: « selection », « success »,
 * « warning ». `jest.restoreAllMocks()` gives the real phone back.
 */
export function pulses(phone: Phone = 'android'): string[] {
  jest.replaceProperty(Platform, 'OS', phone);
  const felt: string[] = [];
  jest.spyOn(Haptics, 'selectionAsync').mockImplementation(async () => {
    felt.push('selection');
  });
  jest.spyOn(Haptics, 'notificationAsync').mockImplementation(async (type) => {
    felt.push(String(type));
  });
  return felt;
}
