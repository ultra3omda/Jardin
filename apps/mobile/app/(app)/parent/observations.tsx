import { ScrollView } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { ObservationCard } from '@/components/school-life/observation-card';
import { PagedCards } from '@/components/school-life/paged-cards';
import { useObservations } from '@/lib/api/observations';

/** Ce que l'équipe a remarqué et partagé sur les enfants du parent, en lecture seule. */
export default function ParentObservationsScreen() {
  const list = useObservations();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <PagedCards
        list={list}
        keyOf={({ id }) => id}
        failure="Impossible de charger les observations."
        empty={{
          icon: 'eye-outline',
          title: 'Aucune observation',
          description: "Celles que l'équipe partage avec vous apparaîtront ici.",
        }}
        nextLabel="Voir les observations précédentes"
      >
        {(observation) => <ObservationCard observation={observation} />}
      </PagedCards>
    </ScrollView>
  );
}
