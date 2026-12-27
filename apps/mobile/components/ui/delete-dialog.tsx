import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { ConfirmDialog, haptic } from '@klasso/ui-mobile';
import { ApiError } from '@/lib/api/client';

/** What is said when it did not work. */
const FAILURE = {
  delete: 'common.nothingDeleted',
  archive: 'common.nothingArchived',
} as const;

interface DeleteDialogProps {
  /** `archive` puts the entry aside: it can come back. */
  action?: keyof typeof FAILURE;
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
export function DeleteDialog({
  action = 'delete',
  title,
  consequence,
  remove,
  refresh,
  onClose,
}: DeleteDialogProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  // The hand is warned as the question opens: what is deleted does not come back.
  useEffect(() => {
    if (action === 'delete') haptic('warning');
  }, [action]);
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
      destructive={action === 'delete'}
      title={title}
      message={removal.error ? `${t(FAILURE[action])} ${removal.error.message}` : consequence}
      confirmLabel={t(`common.${action}`)}
      loading={removal.isPending}
      onConfirm={() => removal.mutate()}
      onCancel={() => onClose(false)}
    />
  );
}
