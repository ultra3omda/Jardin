// Not in the package.json of this package: see Picker.tsx.
import { RADIUS_PX } from '@ecole-saas/shared';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { Text } from './Text';

interface AvatarProps {
  initials: string;
  size?: number;
}

/** Share of the circle that a letter takes. */
const LETTER = 0.4;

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
        style={{ fontSize: letter, lineHeight: Math.round(letter * 1.25) }}
      >
        {initials.toUpperCase()}
      </Text>
    </View>
  );
}
