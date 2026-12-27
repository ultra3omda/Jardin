import { RADIUS_PX } from '@ecole-saas/shared';
import { View } from 'react-native';

import { Text, hasArabic, useTheme } from '@klasso/ui-mobile';

interface InitialsProps {
  firstName: string;
  lastName: string;
  /** 40 in a row of a list, larger at the head of a file. */
  size?: number;
}

const ROW_SIZE = 40;
/** From this size on, the letters are those of a title. */
const LARGE = 56;

/**
 * Two Arabic letters side by side join into a word that nobody wrote (« لا » for لينا الطرابلسي):
 * a name written in Arabic gives the first letter of the first name alone.
 */
function lettersOf(firstName: string, lastName: string): string {
  const first = firstName.trim()[0] ?? '';
  const last = lastName.trim()[0] ?? '';
  return hasArabic(first + last) ? first || last : `${first}${last}`.toLocaleUpperCase();
}

/**
 * The initials of somebody, on the soft colour of the school: the same for everybody, never a
 * pastel drawn at random (MASTER.md § 7.3). The name is written next to it: a screen reader
 * skips the letters, and they keep their size where the text of the phone is enlarged.
 */
export function Initials({ firstName, lastName, size = ROW_SIZE }: InitialsProps) {
  const theme = useTheme();
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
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
        variant={size >= LARGE ? 'section' : 'hintStrong'}
        allowFontScaling={false}
        style={{ color: theme.primaryText }}
      >
        {lettersOf(firstName, lastName)}
      </Text>
    </View>
  );
}
