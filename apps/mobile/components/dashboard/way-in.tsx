import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { Chevron } from '@/components/ui/chevron';
import { useOpenScreen } from '@/lib/open-screen';

interface WayInProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  /** What there is behind it, on two lines at most. */
  detail: string;
  route: string;
}

/** The dark card of the first screen, which leads to a whole part of the app. */
export function WayIn({ icon, title, detail, route }: WayInProps) {
  const openScreen = useOpenScreen();
  return (
    <Pressable
      onPress={() => openScreen(route)}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: colors.ink[900],
        borderRadius: 16,
        padding: 16,
        marginTop: 16,
      }}
    >
      <Ionicons name={icon} size={22} color={colors.ambre[500]} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.white }}>{title}</Text>
        <Text style={{ fontSize: 12, color: colors.ink[300], marginTop: 2 }} numberOfLines={2}>
          {detail}
        </Text>
      </View>
      <Chevron towards="next" color={colors.ink[300]} />
    </Pressable>
  );
}
