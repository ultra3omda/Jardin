import { Text } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';

/** A word or two about somebody, near their name. */
export function Badge({ children }: { children: string }) {
  return (
    <Text
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: radius.sm,
        overflow: 'hidden',
        fontSize: 11,
        fontWeight: '600',
        color: colors.ink[700],
        backgroundColor: colors.paper[100],
      }}
    >
      {children}
    </Text>
  );
}
