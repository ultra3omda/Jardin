'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { deleteActivity, type Activity } from '@/lib/api/activities';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

export interface ActivityRemovalProps {
  activity: Activity;
  onDone: () => void;
  onCancel: () => void;
}

/** Asks before an activity disappears, with its participants and its report. */
export function ActivityRemoval({ activity, onDone, onCancel }: ActivityRemovalProps) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const removal = useMutation({
    mutationFn: () => deleteActivity(requireToken(token), activity.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['activities'] });
      toast.success('Activité supprimée.');
      onDone();
    },
    onError: (error) => {
      toast.error(`L'activité n'est pas supprimée. ${errorMessage(error)}`);
      onCancel();
    },
  });

  return (
    <ConfirmDialog
      open
      title="Supprimer cette activité ?"
      description={
        activity.report
          ? `« ${activity.name} » disparaît pour tout le monde, avec son rapport.`
          : `« ${activity.name} » disparaît pour tout le monde.`
      }
      confirmLabel="Supprimer"
      destructive
      loading={removal.isPending}
      onConfirm={() => removal.mutate()}
      onCancel={onCancel}
    />
  );
}
