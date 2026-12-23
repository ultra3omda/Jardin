import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';

import { ConfirmDialog } from '@klasso/ui-mobile';
import { ApiError } from '@/lib/api/client';

interface DeleteDialogProps {
  /** The question, with the name of what goes: "Supprimer « Ligne Nord » ?". */
  title: string;
  /** What will no longer be there, and for whom. */
  consequence: string;
  remove: () => Promise<unknown>;
  /** The lists that showed it. */
  refresh: QueryKey[];
  onClose: (isRemoved: boolean) => void;
}

/** A colleague removed it in the meantime: nothing is left to do. */
function isAlreadyGone(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** Asks before removing an entry. Shown while an entry is chosen; a failure is said in place. */
export function DeleteDialog({ title, consequence, remove, refresh, onClose }: DeleteDialogProps) {
  const queryClient = useQueryClient();
  const removal = useMutation({
    mutationFn: async () => {
      try {
        await remove();
      } catch (error) {
        if (!isAlreadyGone(error)) throw error;
      }
    },
    onSuccess: () => {
      for (const queryKey of refresh) void queryClient.invalidateQueries({ queryKey });
      onClose(true);
    },
  });

  return (
    <ConfirmDialog
      visible
      destructive
      title={title}
      message={removal.error ? `Rien n'est supprimé. ${removal.error.message}` : consequence}
      confirmLabel="Supprimer"
      loading={removal.isPending}
      onConfirm={() => removal.mutate()}
      onCancel={() => onClose(false)}
    />
  );
}
