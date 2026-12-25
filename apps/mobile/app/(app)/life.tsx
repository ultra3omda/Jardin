import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '@klasso/ui-mobile';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { useAuthStore } from '@/lib/auth/store';
import { JournalSection } from '@/components/school-life/journal-section';
import { ActivitiesSection } from '@/components/school-life/activities-section';
import { CanteenSection } from '@/components/school-life/canteen-section';
import { SectionHeading } from '@/components/ui/section-heading';

type Segment = 'journal' | 'activities' | 'canteen';

export default function SchoolLifeScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const role = useAuthStore((s) => s.user?.role);
  const tenantType = useAuthStore((s) => s.tenant?.type);

  // Segments adapted to RBAC (§4.8): teachers have no canteen access.
  const segments: Segment[] = useMemo(() => {
    if (role === 'PARENT') return ['journal', 'activities', 'canteen'];
    return ['journal', 'activities'];
  }, [role]);

  const [active, setActive] = useState<Segment>('journal');
  const current = segments.includes(active) ? active : segments[0];

  const title = tenantType === 'KINDERGARTEN' ? t('journal.notebook') : t('shell.tabs.life');

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32 }}
    >
      <SectionHeading section="life" title={title} />

      <View style={{ marginTop: 12, marginBottom: 16 }}>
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
