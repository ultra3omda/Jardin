import { Image, type ImageStyle, type StyleProp } from 'react-native';

import { ILLUSTRATION_SOURCES, type IllustrationName } from './illustration-sources';

export type { IllustrationName } from './illustration-sources';

interface IllustrationProps {
  name: IllustrationName;
  /** Width on the screen. The height follows from the shape of the picture. */
  size: number;
  /** What the picture shows, for who cannot see it; empty when it only decorates. */
  alt: string;
  style?: StyleProp<ImageStyle>;
}

/** Width over height: the scenes of the first steps stand, those of the activities lie. */
const SCENES: [prefix: string, ratio: number][] = [
  ['accueil-', 4 / 5],
  ['activite-', 16 / 9],
];

/** Every other picture is a small square one, on a transparent background. */
export function ratioOf(name: IllustrationName): number {
  return SCENES.find(([prefix]) => name.startsWith(prefix))?.[1] ?? 1;
}

/** A picture that says nothing more than the words next to it is skipped by a screen reader. */
const DECORATION = {
  accessible: false,
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
  'aria-hidden': true,
} as const;

/**
 * A picture of the app (MASTER.md § 9): on white or on the paper only, never in a list, a table
 * or a form. Its colours do not follow those of the school, and it is not turned over in Arabic.
 */
export function Illustration({ name, size, alt, style }: IllustrationProps) {
  const read = alt
    ? ({ accessible: true, accessibilityRole: 'image', accessibilityLabel: alt } as const)
    : DECORATION;
  return (
    <Image
      {...read}
      source={ILLUSTRATION_SOURCES[name]}
      resizeMode="contain"
      style={[{ width: size, height: Math.round(size / ratioOf(name)) }, style]}
    />
  );
}
