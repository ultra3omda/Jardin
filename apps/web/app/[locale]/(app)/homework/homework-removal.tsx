'use client';

import { ConfirmedAction } from '@/components/crud/confirmed-action';
import { deleteHomework, HOMEWORK_KEY, type Homework } from '@/lib/api/homework';

export interface HomeworkRemovalProps {
  homework: Homework;
  onDone: () => void;
  onCancel: () => void;
}

/** Asks before a homework disappears, with what was recorded about it. */
export function HomeworkRemoval({
  homework: { id, title, submissionCount },
  onDone,
  onCancel,
}: HomeworkRemovalProps) {
  return (
    <ConfirmedAction
      title="Supprimer ce devoir ?"
      description={
        submissionCount > 0
          ? `« ${title} » disparaît aussi pour les parents, avec le suivi des rendus.`
          : `« ${title} » disparaît aussi pour les parents.`
      }
      confirmLabel="Supprimer"
      destructive
      act={(token) => deleteHomework(token, id)}
      outdates={HOMEWORK_KEY}
      done="Devoir supprimé."
      notDone="Le devoir n'est pas supprimé."
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}
