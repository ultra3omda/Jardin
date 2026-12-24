import { useTranslation } from 'react-i18next';
import { ScrollView } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { ObservationCard } from '@/components/school-life/observation-card';
import { PagedCards } from '@/components/school-life/paged-cards';
import { useObservations } from '@/lib/api/observations';

/** Ce que l'équipe a remarqué et partagé sur les enfants du parent, en lecture seule. */
export default function ParentObservationsScreen() {
  const { t } = useTranslation();
  const list = useObservations();
  return (
    <ScrollView
      // Texts alone: in a browser, nothing else would let the keyboard scroll the page.
      tabIndex={0}
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <PagedCards
        list={list}
        keyOf={({ id }) => id}
        failure={t('observations.notLoaded')}
        empty={{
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
