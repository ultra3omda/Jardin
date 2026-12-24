'use client';

import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

export interface DeleteDialogProps<T> {
  /** What is about to be removed; `null` while nothing is asked. */
  item: T | null;
  /** The question, with the name of the item: "Supprimer « Ligne Nord » ?". */
  title: (item: T) => string;
  /** What will no longer be there, and for whom. */
  consequence: (item: T) => string;
  remove: (token: string, item: T) => Promise<unknown>;
  /** Said once it is done: "Ligne supprimée.". */
  done: string;
  /** The lists that showed the item. */
  refresh: QueryKey[];
  onClose: () => void;
}

/** Asks before removing an entry of a list, then removes it and says how it went. */
export function DeleteDialog<T>({
  item,
  title,
  consequence,
  remove,
  done,
  refresh,
  onClose,
}: DeleteDialogProps<T>) {
  const t = useTranslations('common');
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const errorMessage = useErrorMessage();
  const toast = useToast();

  const removal = useMutation({
    mutationFn: (target: T) => remove(requireToken(accessToken), target),
    onSuccess: () => toast.success(done),
    onError: (error) => toast.error(errorMessage(error)),
    // Also after a failure: a colleague may have removed the entry in the meantime.
    onSettled: () => {
      for (const queryKey of refresh) void queryClient.invalidateQueries({ queryKey });
      onClose();
    },
  });

  if (item === null) return null;
  return (
    <ConfirmDialog
      open
      destructive
      title={title(item)}
      description={consequence(item)}
      confirmLabel={t('delete')}
      loading={removal.isPending}
      onConfirm={() => removal.mutate(item)}
      onCancel={onClose}
    />
  );
}
