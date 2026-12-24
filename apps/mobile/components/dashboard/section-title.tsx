import { Text } from 'react-native';

import { colors } from '@klasso/ui-mobile';

/** Names a part of the first screen of a parent. */
export function SectionTitle({ children }: { children: string }) {
  return (
    <Text
      accessibilityRole="header"
      style={{
        fontSize: 14,
        fontWeight: '700',
        color: colors.ink[900],
        marginTop: 16,
        marginBottom: 10,
      }}
    >
      {children}
    </Text>
  );
}
