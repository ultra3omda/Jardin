import type { ReactNode } from 'react';
import { View } from 'react-native';

import { TextLink } from '@/components/ui/text-link';
import { useOpenScreen } from '@/lib/open-screen';
import { SectionTitle } from './section-title';

interface SectionCardProps {
  title: string;
  children: ReactNode;
  /** The way to the whole list, when the part shows only its beginning. */
  link?: { label: string; route: string };
}

/**
 * A titled part of the first screen. What it lists is read, not opened: it lies on the paper,
 * without a card around it (MASTER.md § 6).
 */
export function SectionCard({ title, children, link }: SectionCardProps) {
  const openScreen = useOpenScreen();
  return (
    <View>
      <SectionTitle>{title}</SectionTitle>
      {children}
      {link ? (
        <View style={{ flexDirection: 'row', marginStart: -8 }}>
          <TextLink label={link.label} onPress={() => openScreen(link.route)} />
        </View>
      ) : null}
    </View>
  );
}
