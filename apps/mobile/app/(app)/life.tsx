import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { semantic } from '@klasso/ui-mobile';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { ActivitiesSection } from '@/components/school-life/activities-section';
import { CanteenSection } from '@/components/school-life/canteen-section';
import { JournalSection } from '@/components/school-life/journal-section';
import { useSectionTitle } from '@/components/ui/page-header';
import { SectionHeading } from '@/components/ui/section-heading';
import { ACTIVITIES_KEY } from '@/lib/api/activities';
import { MENUS_KEY } from '@/lib/api/canteen';
import { JOURNAL_KEY } from '@/lib/api/journal';
import { useAuthStore } from '@/lib/auth/store';
import { useRefreshControl } from '@/lib/use-refresh-control';

type Segment = 'journal' | 'activities' | 'canteen';

/** What each part of the screen reads again when it is pulled down. */
const READ_AGAIN = {
  journal: JOURNAL_KEY,
  activities: ACTIVITIES_KEY,
  canteen: MENUS_KEY,
} as const;

/** The day of the children: their journal, the activities and, for a parent, the canteen. */
export default function SchoolLifeScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const role = useAuthStore((s) => s.user?.role);

  // Segments adapted to RBAC (§4.8): teachers have no canteen access.
  const segments: Segment[] = useMemo(() => {
    if (role === 'PARENT') return ['journal', 'activities', 'canteen'];
    return ['journal', 'activities'];
  }, [role]);

  const [active, setActive] = useState<Segment>('journal');
  const current = segments.includes(active) ? active : segments[0];

  // The screen is called as its tab is; who has no tab for it came from « Plus ».
  const title = useSectionTitle('life') || t('shell.tabs.journal');
  const refreshControl = useRefreshControl(() =>
    queryClient.invalidateQueries({ queryKey: READ_AGAIN[current] }),
  );

  return (
    <ScrollView
      refreshControl={refreshControl}
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32 }}
    >
      <SectionHeading section="life" title={title} />

      <View style={{ marginBottom: 24 }}>
        <SegmentedTabs
          tabs={segments.map((value) => ({ value, label: t(`${value}.title`) }))}
          value={current}
          onChange={setActive}
        />
      </View>

      {current === 'journal' && <JournalSection />}
      {current === 'activities' && <ActivitiesSection />}
      {current === 'canteen' && <CanteenSection />}
    </ScrollView>
  );
}
