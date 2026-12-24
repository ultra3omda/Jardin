/**
 * What cannot be read on a rendered screen: the texts whose colour is too close to what is
 * painted behind them. WCAG asks for 4.5:1, or 3:1 for a large text; what is disabled is exempt.
 */
import { StyleSheet, type TextStyle } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';

import { colors } from '@klasso/ui-mobile/src/tokens/colors';
import { contrastRatio } from '@klasso/ui-mobile/src/tokens/contrast';

const NORMAL_TEXT = 4.5;
const LARGE_TEXT = 3;
/** 18 and 14 points, in pixels. */
const LARGE_SIZE = 24;
const LARGE_BOLD_SIZE = 18.66;

interface Surroundings {
  /** What is painted behind, all layers mixed. */
  background: string;
  color: string;
  size: number;
  isBold: boolean;
}

const DEFAULTS = { color: '#000000', size: 14, isBold: false };

/** One line per text that cannot be read, with the colours that are too close. */
export function unreadableTexts(
  root: ReactTestInstance,
  page: string = colors.paper[50],
): string[] {
  return visit(root, { ...DEFAULTS, background: page });
}

/** Called on what every test of a screen leaves on it. */
export function assertReadable(root: ReactTestInstance): void {
  const pale = unreadableTexts(root);
  if (pale.length > 0) throw new Error(`These texts cannot be read:\n${pale.join('\n')}`);
}

function visit(node: ReactTestInstance, around: Surroundings): string[] {
  // Only the native views are painted; the components around them are not.
  if (typeof node.type !== 'string') return visitChildren(node, around);
  if (isDisabled(node.props)) return [];
  const here = paint(StyleSheet.flatten(node.props.style as TextStyle) ?? {}, around);
  return [...placeholderOf(node, here), ...visitChildren(node, here)];
}

function visitChildren(node: ReactTestInstance, here: Surroundings): string[] {
  return node.children.flatMap((child) =>
    typeof child === 'string' ? tooClose(child, here) : visit(child, here),
  );
}

function isDisabled(props: Record<string, unknown>): boolean {
  const state = props.accessibilityState as { disabled?: boolean } | undefined;
  return state?.disabled === true || props['aria-disabled'] === true || props.editable === false;
}

function placeholderOf({ props }: ReactTestInstance, here: Surroundings): string[] {
  if (!props.placeholder || props.value) return [];
  const color = mix(String(props.placeholderTextColor ?? here.color), here.background);
  return tooClose(String(props.placeholder), { ...here, color });
}

function paint(style: TextStyle, around: Surroundings): Surroundings {
  const opacity = typeof style.opacity === 'number' ? style.opacity : 1;
  const background = style.backgroundColor
    ? mix(String(style.backgroundColor), around.background, opacity)
    : around.background;
  const weight = `${style.fontWeight ?? ''} ${style.fontFamily ?? ''}`;
  return {
    background,
    color: mix(String(style.color ?? around.color), background, opacity),
    size: typeof style.fontSize === 'number' ? style.fontSize : around.size,
    isBold: weight.trim() ? /[789]00|bold/i.test(weight) : around.isBold,
  };
}

function tooClose(text: string, { color, background, size, isBold }: Surroundings): string[] {
  const isLarge = size >= LARGE_SIZE || (isBold && size >= LARGE_BOLD_SIZE);
  const ratio = contrastRatio(color, background);
  if (!text.trim() || ratio >= (isLarge ? LARGE_TEXT : NORMAL_TEXT)) return [];
  return [`"${text}": ${color} on ${background} (${ratio.toFixed(2)})`];
}

/** What the eye sees when `color` is painted over the opaque colour `under`. */
function mix(color: string, under: string, opacity = 1): string {
  const [r, g, b, alpha] = channelsOf(color);
  const below = channelsOf(under);
  const share = alpha * opacity;
  const mixed = [r, g, b].map((value, i) => Math.round(value * share + below[i] * (1 - share)));
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

const NAMED: Record<string, string> = {
  white: '#ffffff',
  black: '#000000',
  transparent: '#00000000',
};

function channelsOf(color: string): number[] {
  const known = NAMED[color] ?? color;
  const numbers = /^rgba?\(([^)]+)\)$/.exec(known)?.[1].split(',').map(Number);
  if (numbers) return [...numbers.slice(0, 3), numbers[3] ?? 1];
  if (!/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(known)) throw new Error(`Unknown colour ${color}`);
  const [r, g, b, alpha = 255] = (known.slice(1).match(/../g) ?? []).map((hex) =>
    parseInt(hex, 16),
  );
  return [r, g, b, alpha / 255];
}
