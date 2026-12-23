import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import type { TenantType, UserRole } from '@/lib/auth/types';
import { toolsFor } from '@/lib/manage-tools';
import { openScreen } from '@/lib/open-screen';

const HUB = '/(app)/manage';
/** As many names as fit on two lines. */
const NAMED = 5;

/** The way to every screen of someone that has no tab. */
export function ToolsLink({ role, school }: { role: UserRole; school: TenantType }) {
  const tools = toolsFor(role, school);
  if (tools.length === 0) return null;
  const title = role === 'SCHOOL_ADMIN' ? 'Gérer l’établissement' : 'Mes outils';
  return (
    <Pressable
      onPress={() => openScreen(HUB)}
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
      <Ionicons name="grid-outline" size={22} color={colors.ambre[500]} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.white }}>{title}</Text>
        <Text style={{ fontSize: 12, color: colors.ink[300], marginTop: 2 }} numberOfLines={2}>
          {tools
            .slice(0, NAMED)
            .map((tool) => tool.title)
            .join(', ')}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.ink[300]} />
    </Pressable>
  );
}
