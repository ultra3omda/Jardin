'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ConfirmDialog, type ConfirmDialogProps } from '@/components/ui/confirm-dialog';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

interface Props extends Pick<ConfirmDialogProps, 'title' | 'description' | 'destructive'> {
  confirmLabel: string;
  /** What is done once confirmed. */
  action: (token: string) => Promise<unknown>;
  /** The kinds of data read again, done or not: a refusal often means that they had changed. */
  refresh: readonly string[];
  /** Said once it is done. */
  done: string;
  onClose: () => void;
}

/** Asks, acts, then says how it went. */
export function ConfirmAction({ action, refresh, done, onClose, ...dialog }: Props) {
  const errorText = useErrorMessage();
  const toast = useToast();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();

  const run = useMutation({
    mutationFn: () => action(requireToken(accessToken)),
    onSuccess: () => toast.success(done),
    onError: (error) => toast.error(errorText(error)),
    onSettled: () => {
      refresh.forEach((kind) => void queryClient.invalidateQueries({ queryKey: [kind] }));
      // A toast stays under an open dialog: the reason of a refusal would not be seen.
      onClose();
    },
  });

  return (
    <ConfirmDialog
      open
      {...dialog}
      loading={run.isPending}
      onConfirm={() => run.mutate()}
      onCancel={onClose}
    />
  );
}
