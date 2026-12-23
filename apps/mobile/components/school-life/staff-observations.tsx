import { useState } from 'react';
import { Text, View } from 'react-native';

import { Button, colors } from '@klasso/ui-mobile';
import {
  OBSERVATIONS_KEY,
  deleteObservation,
  shareObservation,
  useObservations,
  type Observation,
} from '@/lib/api/observations';
import { ConfirmedAction } from './confirmed-action';
import { ObservationCard } from './observation-card';
import { PagedCards } from './paged-cards';

interface Asked {
  action: 'share' | 'delete';
  observation: Observation;
}

/** What the staff wrote about the pupils; who may change it can share it and remove it. */
export function StaffObservations() {
  const list = useObservations();
  const [asked, setAsked] = useState<Asked | null>(null);
  const close = () => setAsked(null);

  return (
    <View>
      <PagedCards
        list={list}
        keyOf={({ id }) => id}
        failure="Impossible de charger les observations."
        empty={{
          icon: 'eye-outline',
          title: 'Aucune observation',
          description: "Celles de l'équipe apparaîtront ici.",
        }}
        nextLabel="Voir les observations précédentes"
      >
        {(observation) => (
          <ObservationCard
            observation={observation}
            actions={
              <StaffActions
                observation={observation}
                onAsk={(action) => setAsked({ action, observation })}
              />
            }
          />
        )}
      </PagedCards>
      {asked?.action === 'share' ? <Sharing {...asked} onClose={close} /> : null}
      {asked?.action === 'delete' ? <Removal {...asked} onClose={close} /> : null}
    </View>
  );
}

function StaffActions({
  observation: { title, visibleToParent, canChange },
  onAsk,
}: {
  observation: Observation;
  onAsk: (action: Asked['action']) => void;
}) {
  const sharing = visibleToParent ? 'Masquer aux parents' : 'Rendre visible aux parents';
  return (
    <View style={{ gap: 10, marginTop: 12 }}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[500] }}>
        {visibleToParent ? 'Visible par les parents' : "Réservée à l'équipe"}
      </Text>
      {canChange ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Button
            label={sharing}
            accessibilityLabel={`${sharing} : ${title}`}
            variant="secondary"
            onPress={() => onAsk('share')}
          />
          <Button
            label="Supprimer"
            accessibilityLabel={`Supprimer : ${title}`}
            variant="ghost"
            onPress={() => onAsk('delete')}
          />
        </View>
      ) : null}
    </View>
  );
}

interface QuestionProps {
  observation: Observation;
  onClose: () => void;
}

/** Asks before the parents are told about an observation: that cannot be taken back. */
function Sharing({ observation, onClose }: QuestionProps) {
  const { id, title, studentName, visibleToParent: isShared } = observation;
  const texts = isShared
    ? {
        title: 'Masquer cette observation aux parents ?',
        message: `« ${title} », sur ${studentName} : ses parents ne pourront plus la lire.`,
        confirmLabel: 'Masquer',
        notDone: 'Les parents voient toujours cette observation.',
      }
    : {
        title: 'Rendre cette observation visible aux parents ?',
        message: `« ${title} », sur ${studentName} : ses parents sont prévenus tout de suite et peuvent la lire.`,
        confirmLabel: 'Rendre visible',
        notDone: "L'observation reste réservée à l'équipe.",
      };
  return (
    <ConfirmedAction
      {...texts}
      act={() => shareObservation(id, !isShared)}
      outdates={OBSERVATIONS_KEY}
      onClose={onClose}
    />
  );
}

/** Asks before an observation disappears, for the parents too when they can read it. */
function Removal({ observation, onClose }: QuestionProps) {
  const { id, title, studentName, visibleToParent } = observation;
  return (
    <ConfirmedAction
      title="Supprimer cette observation ?"
      message={
        visibleToParent
          ? `« ${title} », sur ${studentName}, disparaît aussi pour ses parents.`
          : `« ${title} », sur ${studentName}, disparaît pour toute l'équipe.`
      }
      confirmLabel="Supprimer"
      destructive
      act={() => deleteObservation(id)}
      outdates={OBSERVATIONS_KEY}
      notDone="L'observation n'est pas supprimée."
      onClose={onClose}
    />
  );
}
