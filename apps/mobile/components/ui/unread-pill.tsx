import { RADIUS_PX } from '@ecole-saas/shared';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Text, semantic, useTheme } from '@klasso/ui-mobile';

/** Past nine, the counter says « 9+ »: it stays as wide as the icon it stands on. */
const MOST_COUNTED = 9;
/** It grows with the text of the phone, as far as it still stands on an icon. */
const LARGEST = 1.3;

interface UnreadPillProps {
  count: number;
  style?: StyleProp<ViewStyle>;
}

/** What waits to be read, in the colour of the school: a message not read is not an error. */
export function UnreadPill({ count, style }: UnreadPillProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          minWidth: 20,
          alignItems: 'center',
          paddingHorizontal: 4,
          borderRadius: RADIUS_PX.pill,
          borderWidth: 1,
          borderColor: semantic.card,
          backgroundColor: theme.primary,
        },
        style,
      ]}
    >
      <Text variant="chip" tone="onAction" maxFontSizeMultiplier={LARGEST}>
        {count > MOST_COUNTED ? `${MOST_COUNTED}+` : count}
      </Text>
    </View>
  );
}
