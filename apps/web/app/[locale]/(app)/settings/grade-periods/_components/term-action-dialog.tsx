'use client';

import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  useDeleteGradePeriod,
  useUpdateGradePeriod,
  type GradePeriod,
} from '@/lib/api/grade-periods';
import { useToast } from '@/lib/ui/use-toast';

export type TermAction = 'close' | 'reopen' | 'delete';

interface TermActionDialogProps {
  action: TermAction;
  term: GradePeriod;
  onRefused: (error: unknown) => void;
  onClose: () => void;
}

/** Closes, reopens or deletes a term, once its consequence was read. */
export function TermActionDialog({
  action,
  term,
  onRefused,
  onClose,
}: TermActionDialogProps): JSX.Element {
  const update = useUpdateGradePeriod();
  const remove = useDeleteGradePeriod();
  const toast = useToast();
  const t = useTranslations('terms');
  const tCommon = useTranslations('common');
  const name = `${term.name} ${term.schoolYear}`;
  const then = {
    onSuccess: () => toast.success(t(`${action}Done`)),
    onError: onRefused,
    onSettled: onClose,
  };
  const confirm = () => {
    if (action === 'delete') remove.mutate(term.id, then);
    else update.mutate({ id: term.id, isClosed: action === 'close' }, then);
  };

  return (
    <ConfirmDialog
      open
      title={
        action === 'delete' ? tCommon('deleteNamed', { name }) : t(`${action}Question`, { name })
      }
      description={t(`${action}Text`)}
      confirmLabel={action === 'delete' ? tCommon('delete') : t(action)}
      destructive={action === 'delete'}
      loading={update.isPending || remove.isPending}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}
