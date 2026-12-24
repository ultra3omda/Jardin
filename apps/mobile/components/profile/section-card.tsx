import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Text, View } from 'react-native';

import { colors, fonts, radius, useTheme } from '@klasso/ui-mobile';

interface SectionCardProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  children: ReactNode;
}

/** A part of the profile, under its name. */
export function SectionCard({ icon, title, children }: SectionCardProps) {
  const theme = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        padding: 16,
        gap: 12,
        borderWidth: 1,
        borderColor: colors.line,
        shadowColor: colors.ink[900],
        shadowOpacity: 0.05,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 3 },
        elevation: 2,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name={icon} size={16} color={theme.primary} />
        <Text style={{ fontSize: 13, fontFamily: fonts.bodyBold, color: colors.ink[500] }}>
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}
