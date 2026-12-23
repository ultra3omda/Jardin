'use client';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import {
  deleteObservation,
  OBSERVATIONS_KEY,
  updateObservation,
  type Observation,
} from '@/lib/api/observations';

export interface ObservationQuestionProps {
  observation: Observation;
  onDone: () => void;
  onCancel: () => void;
}

/** Asks before an observation disappears, for the parents too when they can read it. */
export function ObservationRemoval({ observation, onDone, onCancel }: ObservationQuestionProps) {
  const { id, title, studentName, visibleToParent } = observation;
  return (
    <ConfirmedAction
      title="Supprimer cette observation ?"
      description={
        visibleToParent
          ? `« ${title} », sur ${studentName}, disparaît aussi pour ses parents.`
          : `« ${title} », sur ${studentName}, disparaît pour toute l'équipe.`
      }
      confirmLabel="Supprimer"
      destructive
      act={(token) => deleteObservation(token, id)}
      outdates={OBSERVATIONS_KEY}
      done="Observation supprimée."
      notDone="L'observation n'est pas supprimée."
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}

/** Asks before the parents are told about an observation: that cannot be taken back. */
export function ObservationSharing({ observation, onDone, onCancel }: ObservationQuestionProps) {
  const { id, title, studentName, visibleToParent: isShared } = observation;
  const texts = isShared
    ? {
        title: 'Masquer cette observation aux parents ?',
        description: `« ${title} », sur ${studentName} : ses parents ne pourront plus la lire.`,
        confirmLabel: 'Masquer',
        done: 'Observation masquée aux parents.',
        notDone: 'Les parents voient toujours cette observation.',
      }
    : {
        title: 'Rendre cette observation visible aux parents ?',
        description: `« ${title} », sur ${studentName} : ses parents sont prévenus tout de suite et peuvent la lire.`,
        confirmLabel: 'Rendre visible',
        done: 'Observation visible par les parents.',
        notDone: "L'observation reste réservée à l'équipe.",
      };
  return (
    <ConfirmedAction
      {...texts}
      act={(token) => updateObservation(token, id, { visibleToParent: !isShared })}
      outdates={OBSERVATIONS_KEY}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}
