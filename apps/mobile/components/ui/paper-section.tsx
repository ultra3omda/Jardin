import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text, semantic } from '@klasso/ui-mobile';

interface PaperSectionProps {
  title: string;
  /** One sentence that says what the section is for. */
  help?: string;
  children: ReactNode;
}

/**
 * A part of a page of settings, laid on the paper under its title: a hairline parts it from the
 * one before, and nothing frames it (MASTER.md § 6, « tout n'est pas une carte »).
 */
export function PaperSection({ title, help, children }: PaperSectionProps) {
  return (
    <View style={{ gap: 12, paddingTop: 24, borderTopWidth: 1, borderTopColor: semantic.hairline }}>
      <View style={{ gap: 4 }}>
        <Text variant="section" accessibilityRole="header">
          {title}
        </Text>
        {help ? (
          <Text variant="hint" tone="muted">
            {help}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}
