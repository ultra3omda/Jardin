'use client';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { formatDay } from '@/lib/api/classroom';
import {
  deleteIncident,
  DISCIPLINE_KEY,
  resolveIncident,
  type DisciplineIncident,
} from '@/lib/api/discipline';

export interface IncidentQuestionProps {
  incident: DisciplineIncident;
  onDone: () => void;
  onCancel: () => void;
}

/** Asks before an incident is closed: nothing opens it again. */
export function IncidentResolution({ incident, onDone, onCancel }: IncidentQuestionProps) {
  const { id, studentName, occurredAt } = incident;
  return (
    <ConfirmedAction
      title="Marquer cet incident comme résolu ?"
      description={`${studentName}, ${formatDay(occurredAt, 'full')}. Un incident résolu ne peut pas être rouvert.`}
      confirmLabel="Résoudre"
      act={(token) => resolveIncident(token, id)}
      outdates={DISCIPLINE_KEY}
      done="Incident résolu."
      notDone="L'incident est toujours en cours."
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}

/** Asks before an incident disappears, for the parents of the child too. */
export function IncidentRemoval({ incident, onDone, onCancel }: IncidentQuestionProps) {
  const { id, studentName, occurredAt } = incident;
  return (
    <ConfirmedAction
      title="Supprimer cet incident ?"
      description={`${studentName}, ${formatDay(occurredAt, 'full')} : il disparaît aussi pour ses parents.`}
      confirmLabel="Supprimer"
      destructive
      act={(token) => deleteIncident(token, id)}
      outdates={DISCIPLINE_KEY}
      done="Incident supprimé."
      notDone="L'incident n'est pas supprimé."
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}
