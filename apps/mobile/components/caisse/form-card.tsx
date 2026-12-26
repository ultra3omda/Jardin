import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Card, Text } from '@klasso/ui-mobile';

interface FormCardProps {
  title: string;
  /** What has to be known before the form is filled in. */
  help?: string;
  children: ReactNode;
}

/** A form of the cash desk, under its title. */
export function FormCard({ title, help, children }: FormCardProps) {
  return (
    <Card style={{ marginTop: 24 }}>
      <View style={{ gap: 4, marginBottom: 12 }}>
        <Text variant="cardTitle" accessibilityRole="header">
          {title}
        </Text>
        {help ? (
          <Text variant="hint" tone="muted">
            {help}
          </Text>
        ) : null}
      </View>
      {children}
    </Card>
  );
}
