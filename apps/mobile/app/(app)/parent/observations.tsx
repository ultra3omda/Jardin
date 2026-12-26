import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { semantic } from '@klasso/ui-mobile';
import { ObservationCard } from '@/components/school-life/observation-card';
import { PagedCards } from '@/components/school-life/paged-cards';
import { useObservations } from '@/lib/api/observations';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** Ce que l'équipe a remarqué et partagé sur les enfants du parent, en lecture seule. */
export default function ParentObservationsScreen() {
  const { t } = useTranslation();
  const list = useObservations();
  const refreshControl = useRefreshControl(list.refetch);
  return (
    <ScrollView
      // Texts alone: in a browser, nothing else would let the keyboard scroll the page.
      tabIndex={0}
      refreshControl={refreshControl}
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <PagedCards
        list={list}
        keyOf={({ id }) => id}
        failure={t('observations.notLoaded')}
        empty={{
          // No picture is drawn for this page: it keeps its icon (ADR 0019).
          icon: 'eye-outline',
          title: t('observations.none'),
          description: t('observations.noneForParents'),
        }}
        nextLabel={t('observations.earlier')}
      >
        {(observation) => <ObservationCard observation={observation} />}
      </PagedCards>
    </ScrollView>
  );
}
