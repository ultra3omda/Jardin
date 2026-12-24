import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { colors, radius, tintOf } from '@klasso/ui-mobile';
import type { TenantType } from '@/lib/auth/types';
import { familyShortcuts, type FamilyShortcut } from '@/lib/family-shortcuts';
import { useOpenScreen } from '@/lib/open-screen';
import { SectionTitle } from './section-title';

/** Every screen that a parent may open, those of every day first. */
export function Shortcuts({ school }: { school: TenantType }) {
  const { t } = useTranslation();
  return (
    <>
      <SectionTitle>{t('home.shortcuts.title')}</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {familyShortcuts(school).map((shortcut) => (
          <Shortcut key={shortcut.route} {...shortcut} />
        ))}
      </View>
    </>
  );
}

function Shortcut({ route, label, icon, color }: FamilyShortcut) {
  const { t } = useTranslation();
  const openScreen = useOpenScreen();
  const name = t(label);
  return (
    <Pressable
      onPress={() => openScreen(route)}
      accessibilityRole="button"
      accessibilityLabel={name}
      style={{
        width: '47.5%',
        flexGrow: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 14,
      }}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          backgroundColor: tintOf(color),
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: colors.ink[900] }}>
        {name}
      </Text>
    </Pressable>
  );
}
