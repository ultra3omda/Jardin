/** What a thing to press looks like at rest, then with a finger on it. */
import { StyleSheet, type ViewStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import type { Screen } from './render';

/** The element that is pressed, before the phone draws it: its style still waits for a finger. */
export const pressable = (screen: Screen): ReactTestInstance =>
  screen.root.findAll((node) => typeof node.props.style === 'function').slice(-1)[0];

/** What the element looks like at rest, then with a finger on it. */
export function looks(screen: Screen): Record<'atRest' | 'pressed', ViewStyle> {
  const { style } = pressable(screen).props as {
    style: (state: { pressed: boolean }) => ViewStyle;
  };
  return {
    atRest: StyleSheet.flatten(style({ pressed: false })),
    pressed: StyleSheet.flatten(style({ pressed: true })),
  };
}
