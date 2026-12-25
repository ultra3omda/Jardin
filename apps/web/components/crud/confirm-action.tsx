'use client';

import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';

import { ConfirmDialog, type ConfirmDialogProps } from '@/components/ui/confirm-dialog';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

interface Props<T> extends Pick<
  ConfirmDialogProps,
  'title' | 'description' | 'destructive' | 'cancelLabel'
> {
  confirmLabel: string;
  /** What is done once confirmed. */
  action: (token: string) => Promise<T>;
  /** What is read again, done or not: a refusal often means that a colleague had changed it. */
  refresh: readonly (string | QueryKey)[];
  /** Said once it is done, from what the server answered if needed. */
  done: string | ((answer: T) => string);
  onClose: () => void;
}

/** Asks, acts, then says how it went. */
export function ConfirmAction<T>({ action, refresh, done, onClose, ...dialog }: Props<T>) {
  const errorText = useErrorMessage();
  const toast = useToast();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();

  const run = useMutation({
    mutationFn: () => action(requireToken(accessToken)),
    onSuccess: (answer) => toast.success(typeof done === 'string' ? done : done(answer)),
    onError: (error) => toast.error(errorText(error)),
    onSettled: () => {
      for (const data of refresh) {
        const queryKey = typeof data === 'string' ? [data] : data;
        void queryClient.invalidateQueries({ queryKey });
      }
      // Refused, the question is over too: the list is read again, and the toast says why.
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
