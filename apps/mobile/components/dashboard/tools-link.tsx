import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { Chevron } from '@/components/ui/chevron';
import type { TenantType, UserRole } from '@/lib/auth/types';
import { listOf } from '@/lib/i18n/punctuation';
import { toolsFor } from '@/lib/manage-tools';
import { openScreen } from '@/lib/open-screen';
import { useToolTexts } from '@/lib/use-tool-texts';

const HUB = '/(app)/manage';
/** As many names as fit on two lines. */
const NAMED = 5;

/** The way to every screen of someone that has no tab. */
export function ToolsLink({ role, school }: { role: UserRole; school: TenantType }) {
  const { t } = useTranslation();
  const textsOf = useToolTexts();
  const tools = toolsFor(role, school);
  if (tools.length === 0) return null;
  const title = role === 'SCHOOL_ADMIN' ? t('manage.run') : t('manage.myTools');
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
          {listOf(tools.slice(0, NAMED).map((tool) => textsOf(tool).title))}
        </Text>
      </View>
      <Chevron towards="next" color={colors.ink[300]} />
    </Pressable>
  );
}
