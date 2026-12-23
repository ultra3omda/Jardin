import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';

import { ConfirmDialog } from '@klasso/ui-mobile';

interface ConfirmedActionProps {
  /** The question: "Supprimer cette activité ?" */
  title: string;
  /** What changes, and for whom. */
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  act: () => Promise<unknown>;
  /** What the screens know that is no longer true once it is done. */
  outdates: QueryKey;
  /** Said when it is not done, before the reason: "L'activité n'est pas supprimée." */
  notDone: string;
  onClose: () => void;
}

/** Asks first, then acts. After a failure the question stays with the reason, to try again. */
export function ConfirmedAction({
  message,
  act,
  outdates,
  notDone,
  onClose,
  ...question
}: ConfirmedActionProps) {
  const queryClient = useQueryClient();
  const action = useMutation({
    mutationFn: act,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: outdates });
      onClose();
    },
  });
  return (
    <ConfirmDialog
      visible
      {...question}
      message={action.error ? `${notDone} ${action.error.message}` : message}
      loading={action.isPending}
      onConfirm={() => action.mutate()}
      onCancel={onClose}
    />
  );
}
