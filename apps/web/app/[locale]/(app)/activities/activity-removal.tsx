'use client';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { deleteActivity, type Activity } from '@/lib/api/activities';

export interface ActivityRemovalProps {
  activity: Activity;
  onDone: () => void;
  onCancel: () => void;
}

/** Asks before an activity disappears, with its participants and its report. */
export function ActivityRemoval({
  activity: { id, name, report },
  onDone,
  onCancel,
}: ActivityRemovalProps) {
  return (
    <ConfirmedAction
      title="Supprimer cette activité ?"
      description={
        report
          ? `« ${name} » disparaît pour tout le monde, avec son rapport.`
          : `« ${name} » disparaît pour tout le monde.`
      }
      confirmLabel="Supprimer"
      destructive
      act={(token) => deleteActivity(token, id)}
      outdates={['activities']}
      done="Activité supprimée."
      notDone="L'activité n'est pas supprimée."
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}
