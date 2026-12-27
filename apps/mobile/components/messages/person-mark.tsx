import { RADIUS_PX } from '@ecole-saas/shared';
import { View } from 'react-native';

import { Text, useTheme } from '@klasso/ui-mobile';

const SIDE = 40;
/** The letters grow with the text of the phone, as far as they stay inside their circle. */
const LARGEST = 1.3;

interface PersonMarkProps {
  firstName: string;
  lastName: string;
}

const firstLetter = (name: string) => name.trim().charAt(0).toLocaleUpperCase();

/**
 * The initials of a person, on the soft colour of the school: nobody gets a colour drawn at
 * random. The name is written next to them, so a screen reader skips them.
 */
export function PersonMark({ firstName, lastName }: PersonMarkProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        minWidth: SIDE,
        minHeight: SIDE,
        borderRadius: RADIUS_PX.pill,
        backgroundColor: theme.primaryTint,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text variant="hintStrong" tone="action" maxFontSizeMultiplier={LARGEST}>
        {firstLetter(firstName)}
        {firstLetter(lastName)}
      </Text>
    </View>
  );
}
