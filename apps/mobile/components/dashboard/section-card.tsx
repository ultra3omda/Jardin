import type { ReactNode } from 'react';
import { Pressable, Text } from 'react-native';

import { Card, colors } from '@klasso/ui-mobile';
import { useOpenScreen } from '@/lib/open-screen';

interface SectionCardProps {
  title: string;
  children: ReactNode;
  /** The way to the whole list, when the card shows only its beginning. */
  link?: { label: string; route: string };
}

/** A titled part of the first screen, under the figures. */
export function SectionCard({ title, children, link }: SectionCardProps) {
  const openScreen = useOpenScreen();
  return (
    <Card style={{ marginTop: 16 }}>
      <Text
        accessibilityRole="header"
        style={{ fontSize: 13, fontWeight: '700', color: colors.ink[900], marginBottom: 10 }}
      >
        {title}
      </Text>
      {children}
      {link ? (
        <Pressable
          onPress={() => openScreen(link.route)}
          accessibilityRole="button"
          hitSlop={8}
          style={{ alignSelf: 'flex-start', paddingTop: 12 }}
        >
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ambre[700] }}>
            {link.label}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}
