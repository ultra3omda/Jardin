import type { ReactNode } from 'react';
import { View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';

/** One entry of a list, such as an incident or a visit. */
export function EntryCard({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
        marginBottom: 10,
      }}
    >
      {children}
    </View>
  );
}
