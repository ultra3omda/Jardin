import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@klasso/ui-mobile';
import { FormScreen } from '@/components/ui/form-screen';
import { COLUMN, LoginHero } from './login-hero';

interface EntryScreenProps {
  /** The one title of the screen. */
  title: string;
  /** One sentence that says what to do here. */
  text: string;
  children: ReactNode;
}

/**
 * A screen before the sign-in: the picture and whose app it is, the title, then one column with
 * the fields, the one filled button and the links. It stays above the keyboard.
 */
export function EntryScreen({ title, text, children }: EntryScreenProps) {
  return (
    <FormScreen contentContainerStyle={{ flexGrow: 1 }}>
      <LoginHero />
      <View style={[COLUMN, { gap: 16, padding: 24 }]}>
        <View style={{ gap: 4 }}>
          <Text variant="title" accessibilityRole="header">
            {title}
          </Text>
          <Text tone="muted">{text}</Text>
        </View>
        {children}
      </View>
    </FormScreen>
  );
}
