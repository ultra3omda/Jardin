import { Text } from 'react-native';

import { colors, fonts } from '@klasso/ui-mobile';

export function SectionTitle({ children }: { children: string }) {
  return (
    <Text
      accessibilityRole="header"
      style={{ fontSize: 18, fontFamily: fonts.display, color: colors.ink[900], marginBottom: 12 }}
    >
      {children}
    </Text>
  );
}
