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

/** The name of each pulse, by the milliseconds `haptic()` gives it today. */
const KIND_OF: Record<number, string> = { 10: 'selection', 20: 'success', 40: 'warning' };

/**
 * A phone whose motor has not run yet. Each pulse asked afterwards is added to the list given
 * back, in order, by the name the design system gives it: « selection », « success »,
 * « warning ». The tests read this list and nothing else of the motor.
 */
export function pulses(): string[] {
  jest.replaceProperty(Platform, 'OS', 'android');
  const felt: string[] = [];
  jest.spyOn(Vibration, 'vibrate').mockImplementation((lasting) => {
    felt.push(KIND_OF[Number(lasting)] ?? String(lasting));
  });
  return felt;
}
