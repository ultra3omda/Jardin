// Not in the package.json of this package: see Picker.tsx.
import { RADIUS_PX } from '@ecole-saas/shared';
import { View } from 'react-native';
import { faceFor } from '../lib/arabic-faces';
import { useTheme } from '../theme';
import { hasArabic } from '../tokens/typography';
import { Text } from './Text';

interface AvatarProps {
  initials: string;
  size?: number;
}

/** Share of the circle that a letter takes. */
const LETTER = 0.4;

/** The line of Latin initials, for a letter of 1. */
const LATIN_LINE = 1.25;

/**
 * A phone cuts what goes over a line. Arabic letters take the line their face needs, at the size of
 * the circle, and already have it while the font of the phone writes them.
 */
function lineOf(initials: string, letter: number): number {
  if (!hasArabic(initials)) return Math.round(letter * LATIN_LINE);
  const { fontSize, lineHeight } = faceFor('chip', true, initials);
  return Math.round((letter * lineHeight) / fontSize);
}

/**
 * The initials of a person, in the colour of the school on its soft tint: the same for
 * everybody, never a pastel drawn at random (MASTER.md § 7.3).
 */
export function Avatar({ initials, size = 32 }: AvatarProps) {
  const theme = useTheme();
  const letter = Math.round(size * LETTER);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: RADIUS_PX.pill,
        backgroundColor: theme.primaryTint,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        variant="chip"
        tone="action"
        // The circle does not grow with the text of the phone: its letters keep their size.
        allowFontScaling={false}
        style={{ fontSize: letter, lineHeight: lineOf(initials, letter) }}
      >
        {initials.toUpperCase()}
      </Text>
    </View>
  );
}
