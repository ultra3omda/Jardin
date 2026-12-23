'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { deleteHomework, HOMEWORK_KEY, type Homework } from '@/lib/api/homework';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

export interface HomeworkRemovalProps {
  homework: Homework;
  onDone: () => void;
  onCancel: () => void;
}

/** Asks before a homework disappears, with what was recorded about it. */
export function HomeworkRemoval({ homework, onDone, onCancel }: HomeworkRemovalProps) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const removal = useMutation({
    mutationFn: () => deleteHomework(requireToken(token), homework.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: HOMEWORK_KEY });
      toast.success('Devoir supprimé.');
      onDone();
    },
    onError: (error) => toast.error(`Le devoir n'est pas supprimé. ${errorMessage(error)}`),
  });

  return (
    <ConfirmDialog
      open
      title="Supprimer ce devoir ?"
      description={
        homework.submissionCount > 0
          ? `« ${homework.title} » disparaît aussi pour les parents, avec le suivi des rendus.`
          : `« ${homework.title} » disparaît aussi pour les parents.`
      }
      confirmLabel="Supprimer"
      destructive
      loading={removal.isPending}
      onConfirm={() => removal.mutate()}
      onCancel={onCancel}
    />
  );
}
