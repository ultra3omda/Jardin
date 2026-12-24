'use client';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useDeleteSubject, useUpdateSubject, type SchoolSubject } from '@/lib/api/subjects';
import { useToast } from '@/lib/ui/use-toast';

interface RemoveSubjectDialogProps {
  subject: SchoolSubject;
  onRefused: (error: unknown) => void;
  onClose: () => void;
}

/** Deletes a subject that nothing uses; archives one that has tests or homework. */
export function RemoveSubjectDialog({
  subject: { id, name, isUsed },
  onRefused,
  onClose,
}: RemoveSubjectDialogProps): JSX.Element {
  const update = useUpdateSubject();
  const remove = useDeleteSubject();
  const toast = useToast();
  const then = (done: string) => ({
    onSuccess: () => toast.success(done),
    onError: onRefused,
    onSettled: onClose,
  });

  if (isUsed) {
    return (
      <ConfirmDialog
        open
        title={`Archiver « ${name} » ?`}
        description="Elle ne sera plus proposée pour les évaluations et les devoirs, ni rattachée à des enseignants. Ses notes sont gardées et comptent toujours dans les moyennes. Vous pourrez la restaurer."
        confirmLabel="Archiver"
        loading={update.isPending}
        onConfirm={() => update.mutate({ id, archived: true }, then('Matière archivée.'))}
        onCancel={onClose}
      />
    );
  }
  return (
    <ConfirmDialog
      open
      title={`Supprimer « ${name} » ?`}
      description="Aucune évaluation ni aucun devoir ne s'en sert. La suppression est définitive."
      confirmLabel="Supprimer"
      destructive
      loading={remove.isPending}
      onConfirm={() => remove.mutate(id, then('Matière supprimée.'))}
      onCancel={onClose}
    />
  );
}
