'use client';

import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';
import { useSendOnce } from './use-send-once';

export interface ConfirmedActionProps {
  /** The question: "Supprimer ce devoir ?" */
  title: string;
  /** What changes, and for whom. */
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  act: (token: string) => Promise<unknown>;
  /** What the screens know that is no longer true once it is done. */
  outdates: QueryKey;
  /** Said once it is done: "Devoir supprimé." */
  done: string;
  /** Said when it is not, before the reason: "Le devoir n'est pas supprimé." */
  notDone: string;
  onDone: () => void;
  onCancel: () => void;
}

/** Asks first, acts, then says how it went. After a failure the question stays, to try again. */
export function ConfirmedAction({
  act,
  outdates,
  done,
  notDone,
  onDone,
  ...question
}: ConfirmedActionProps) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const action = useMutation({
    mutationFn: () => act(requireToken(token)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: outdates });
      toast.success(done);
      onDone();
    },
    onError: (error) => toast.error(`${notDone} ${errorMessage(error)}`),
  });
  const confirm = useSendOnce(action.mutateAsync);

  return (
    <ConfirmDialog open {...question} loading={action.isPending} onConfirm={() => confirm()} />
  );
}
