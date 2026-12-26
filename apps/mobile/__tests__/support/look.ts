/** How a screen looks: the colour a text is written in, and what is painted behind it. */
import { Platform, StyleSheet, Vibration, type TextStyle, type ViewStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import type { Screen } from '@/lib/test-utils/render';

const flat = <Style>(node: ReactTestInstance) => StyleSheet.flatten(node.props.style) as Style;

/** The line of the screen that says exactly this. */
function lineOf(screen: Screen, text: string): ReactTestInstance {
  const [line] = screen.root.findAll(
    ({ type, children }) => (type as unknown) === 'Text' && children.join('') === text,
  );
  if (!line) throw new Error(`No line says "${text}"`);
  return line;
}

/** The colour a text is written in. */
export const inkOf = (screen: Screen, text: string) => flat<TextStyle>(lineOf(screen, text)).color;

/** The nearest colour painted behind a text: that of its chip, of its notice or of its card. */
export function paintedBehind(screen: Screen, text: string): unknown {
  for (let node = lineOf(screen, text).parent; node; node = node.parent) {
    const colour = typeof node.type === 'string' && flat<ViewStyle>(node).backgroundColor;
    if (colour) return colour;
  }
  return undefined;
}

/** The colour of the chip that says this word. */
export const chipColour = (screen: Screen, word: string) =>
  flat<ViewStyle>(screen.byRole('text', word)).backgroundColor;

/** Whether what a button folds away is shown. */
export const isUnfolded = (screen: Screen, name: string): unknown =>
  (screen.byRole('button', name).props.accessibilityState as { expanded?: boolean }).expanded;

/** How a button is drawn: filled with a colour, or outlined on the card. */
export const lookOfButton = (screen: Screen, name: string) =>
  flat<ViewStyle>(screen.byRole('button', name));

/** What the hand is told, on the phones that have a motor for it. */
export function pulses() {
  jest.replaceProperty(Platform, 'OS', 'android');
  return jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
}
