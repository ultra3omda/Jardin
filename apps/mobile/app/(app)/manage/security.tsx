import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { DrillsTab } from '@/components/security/drills-tab';
import { IncidentsTab } from '@/components/security/incidents-tab';
import { VisitorsTab } from '@/components/security/visitors-tab';

const TABS = ['incidents', 'visitors', 'drills'] as const;

/** Sécurité : incidents, registre visiteurs, exercices (admin / personnel). */
export default function ManageSecurityScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<(typeof TABS)[number]>('incidents');

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <View style={{ padding: 16, paddingBottom: 0 }}>
        <SegmentedTabs
          tabs={TABS.map((value) => ({ value, label: t(`security.tabs.${value}`) }))}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'incidents' ? <IncidentsTab /> : null}
      {tab === 'visitors' ? <VisitorsTab /> : null}
      {tab === 'drills' ? <DrillsTab /> : null}
    </View>
  );
}
