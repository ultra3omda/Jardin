import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Card, colors } from '@klasso/ui-mobile';

/** A form of the cash desk, under its title. */
export function FormCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ marginTop: 24 }}>
      <Card>
        <Text
          accessibilityRole="header"
          style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900], marginBottom: 12 }}
        >
          {title}
        </Text>
        {children}
      </Card>
    </View>
  );
}
