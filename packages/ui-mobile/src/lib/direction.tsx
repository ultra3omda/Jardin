import { createContext, useContext } from 'react';
import { I18nManager } from 'react-native';

const Direction = createContext<boolean | null>(null);

/**
 * Says which way the page reads where the phone does not know it: in a browser, the direction
 * changes with the language, at once. On a phone the system has set it when the app started.
 */
export const DirectionProvider = Direction.Provider;

/** Whether the page reads from right to left: an arrow « back » then points to the right. */
export function useIsRtl(): boolean {
  return useContext(Direction) ?? I18nManager.isRTL;
}
