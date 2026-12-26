import { StyleSheet, type TextStyle } from 'react-native';

import { colors } from '@klasso/ui-mobile';

import type { Screen } from '@/lib/test-utils/render';

/** The least contrast WCAG 2.1 AA asks between a text and what is behind it. */
export const READABLE = 4.5;

/** Relative luminance of a #rrggbb colour (WCAG 2.1). */
function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((part) => (part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrast(one: string, other: string): number {
  const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

/** The contrast of a text on the sand of the page, a little darker than the white of a card. */
export function contrastOf(screen: Screen, text: string): number {
  const [shown] = screen.root.findAll(
    ({ type, children }) => type === 'Text' && children.join('').includes(text),
  );
  if (!shown) throw new Error(`No text "${text}" on screen`);
  // A text of the design system has several styles, one over the other.
  const { color } = StyleSheet.flatten(shown.props.style as TextStyle);
  return contrast(String(color), colors.paper[50]);
}
