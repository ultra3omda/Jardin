import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { colors, radius, tintOf } from '@klasso/ui-mobile';
import { HubHead } from '@/components/manage/hub-head';
import { OwnPages } from '@/components/manage/own-pages';
import { Chevron } from '@/components/ui/chevron';
import { SectionTitle } from '@/components/ui/section-title';
import { useAuthStore } from '@/lib/auth/store';
import { MANAGE_ENTRIES, hrefOf, type Tool } from '@/lib/manage-hub';
import { toolGroups } from '@/lib/manage-tools';
import { useOpenScreen } from '@/lib/open-screen';
import { useTopEdge } from '@/lib/phone-edges';

/** The tools of the person, by domain, then the pages of theirs that their bar has no room for. */
export default function ManageHubScreen() {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const school = useAuthStore((s) => s.tenant?.type);
  const groups = role && school ? toolGroups(role, school) : [];
  // As a tab, nothing stands above the hub; under the bar of a page, the edge is already kept.
  const top = useTopEdge();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingTop: top + 16, paddingBottom: 32 }}
    >
      <HubHead />
      {groups.map(({ domain, tools }) => (
        <View key={domain} style={{ marginBottom: 18 }}>
          <SectionTitle>{t(`manage.domains.${domain}`)}</SectionTitle>
          {tools.map((tool) => (
            <ToolRow key={tool} tool={tool} />
          ))}
        </View>
      ))}
      <OwnPages />
    </ScrollView>
  );
}

function ToolRow({ tool }: { tool: Tool }) {
  const { icon, color } = MANAGE_ENTRIES[tool];
  const { t } = useTranslation();
  const openScreen = useOpenScreen();
  const title = t(`manage.entries.${tool}.title`);
  const text = t(`manage.entries.${tool}.text`);
  return (
    <Pressable
      onPress={() => openScreen(hrefOf(tool))}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={text}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 16,
        marginBottom: 10,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 12,
          backgroundColor: tintOf(color),
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{title}</Text>
        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>{text}</Text>
      </View>
      <Chevron towards="next" />
    </Pressable>
  );
}
