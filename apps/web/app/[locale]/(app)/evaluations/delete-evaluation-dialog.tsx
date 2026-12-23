'use client';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useDeleteEvaluation, type Evaluation } from '@/lib/api/evaluations';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useToast } from '@/lib/ui/use-toast';

function whatIsLost(gradeCount: number): string {
  if (gradeCount === 0) return "Aucune note n'y est encore saisie.";
  if (gradeCount === 1) return 'La note saisie sera supprimée avec elle, et la moyenne recalculée.';
  return `Les ${gradeCount} notes saisies seront supprimées avec elle, et les moyennes recalculées.`;
}

interface DeleteEvaluationDialogProps {
  evaluation: Evaluation;
  onClose: () => void;
}

export function DeleteEvaluationDialog({
  evaluation,
  onClose,
}: DeleteEvaluationDialogProps): JSX.Element {
  const remove = useDeleteEvaluation();
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const confirm = () =>
    remove.mutate(evaluation.id, {
      onSuccess: () => toast.success('Évaluation supprimée.'),
      onError: (error) => toast.error(errorMessage(error)),
      onSettled: onClose,
    });

  return (
    <ConfirmDialog
      open
      title={`Supprimer « ${evaluation.title} » ?`}
      description={`${evaluation.className}, ${evaluation.subjectName}. ${whatIsLost(evaluation.gradeCount)}`}
      confirmLabel="Supprimer"
      destructive
      loading={remove.isPending}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}
