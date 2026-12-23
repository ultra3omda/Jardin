import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import type { TenantType } from '@/lib/auth/types';
import { familyShortcuts, type FamilyShortcut } from '@/lib/family-shortcuts';
import { openScreen } from '@/lib/open-screen';
import { SectionTitle } from './section-title';

/** Every screen that a parent may open, those of every day first. */
export function Shortcuts({ school }: { school: TenantType }) {
  return (
    <>
      <SectionTitle>Accès rapide</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {familyShortcuts(school).map((shortcut) => (
          <Shortcut key={shortcut.route} {...shortcut} />
        ))}
      </View>
    </>
  );
}

function Shortcut({ route, label, icon, color }: FamilyShortcut) {
  return (
    <Pressable
      onPress={() => openScreen(route)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        width: '47.5%',
        flexGrow: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
      }}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          backgroundColor: `${color}18`,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: colors.ink[900] }}>
        {label}
      </Text>
    </Pressable>
  );
}
