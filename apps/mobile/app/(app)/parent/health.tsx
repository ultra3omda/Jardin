import { useQueryClient } from '@tanstack/react-query';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { semantic } from '@klasso/ui-mobile';
import { HealthRecordCard } from '@/components/health/health-record-card';
import { InfirmaryVisitCard } from '@/components/health/infirmary-visit-card';
import { VaccinationCard } from '@/components/health/vaccination-card';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';
import { PagedCards } from '@/components/school-life/paged-cards';
import {
  useChildrenRecords,
  useChildrenVaccinations,
  useChildrenVisits,
} from '@/lib/api/family-health';
import { HEALTH_RECORDS_KEY } from '@/lib/api/health';
import { useRefreshControl } from '@/lib/use-refresh-control';
import { useTabInAddress } from '@/lib/use-tab-in-address';

const PARTS = ['infirmary', 'vaccinations', 'record'] as const;
type Part = (typeof PARTS)[number];

const LIST_OF: Record<Part, () => JSX.Element> = {
  infirmary: Visits,
  vaccinations: Vaccinations,
  record: Records,
};

/** What each part reads from the school, for a pull that asks for it again. */
const READ_BY: Record<Part, readonly string[]> = {
  infirmary: ['infirmary-visits'],
  vaccinations: ['vaccinations'],
  record: HEALTH_RECORDS_KEY,
};

/** What the school wrote down about the health of the children of the parent, who only reads it. */
export default function ParentHealthScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  // A visit to the infirmary, the first part, is what a notification leads here for.
  const [part, setPart] = useTabInAddress(PARTS);
  const List = LIST_OF[part];
  const refreshControl = useRefreshControl(() =>
    queryClient.invalidateQueries({ queryKey: READ_BY[part] }),
  );
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      <SegmentedTabs
        tabs={PARTS.map((value) => ({ value, label: t(`health.parts.${value}`) }))}
        value={part}
        onChange={setPart}
      />
      <View style={{ marginTop: 16 }}>
        <List />
      </View>
    </ScrollView>
  );
}

const ICON = 'medkit-outline';

function Visits() {
  const { t } = useTranslation();
  return (
    <PagedCards
      list={useChildrenVisits()}
      keyOf={({ id }) => id}
      failure={t('health.visits.notLoaded')}
      empty={{
        icon: ICON,
        title: t('health.visits.none'),
        description: t('health.visits.noneText'),
      }}
      nextLabel={t('health.visits.earlier')}
    >
      {(visit) => <InfirmaryVisitCard visit={visit} />}
    </PagedCards>
  );
}

function Vaccinations() {
  const { t } = useTranslation();
  return (
    <PagedCards
      list={useChildrenVaccinations()}
      keyOf={({ id }) => id}
      failure={t('health.vaccines.notLoaded')}
      empty={{
        icon: ICON,
        title: t('health.vaccines.none'),
        description: t('health.vaccines.noneText'),
      }}
      nextLabel={t('health.vaccines.earlier')}
    >
      {(vaccination) => <VaccinationCard vaccination={vaccination} />}
    </PagedCards>
  );
}

function Records() {
  const { t } = useTranslation();
  return (
    <PagedCards
      list={useChildrenRecords()}
      keyOf={({ id }) => id}
      failure={t('health.notLoaded')}
      empty={{
        icon: ICON,
        title: t('health.family.none'),
        description: t('health.family.noneText'),
      }}
      nextLabel={t('health.family.next')}
    >
      {(record) => <HealthRecordCard record={record} />}
    </PagedCards>
  );
}
