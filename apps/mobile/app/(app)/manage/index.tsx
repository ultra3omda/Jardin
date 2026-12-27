import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { semantic } from '@klasso/ui-mobile';
import { HubHead } from '@/components/manage/hub-head';
import { HubRow, HubRows } from '@/components/manage/hub-row';
import { OwnPages } from '@/components/manage/own-pages';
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
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingTop: top + 16, paddingBottom: 32 }}
    >
      <HubHead />
      {groups.map(({ domain, tools }) => (
        <View key={domain} style={{ marginBottom: 32 }}>
          <SectionTitle>{t(`manage.domains.${domain}`)}</SectionTitle>
          <HubRows>
            {tools.map((tool) => (
              <ToolRow key={tool} tool={tool} />
            ))}
          </HubRows>
        </View>
      ))}
      <OwnPages />
    </ScrollView>
  );
}

/** A tool: what it is called, and nothing under its name. What it holds is said to a screen reader. */
function ToolRow({ tool }: { tool: Tool }) {
  const { t } = useTranslation();
  const openScreen = useOpenScreen();
  return (
    <HubRow
      icon={MANAGE_ENTRIES[tool].icon}
      title={t(`manage.entries.${tool}.title`)}
      accessibilityHint={t(`manage.entries.${tool}.text`)}
      onPress={() => openScreen(hrefOf(tool))}
    />
  );
}
