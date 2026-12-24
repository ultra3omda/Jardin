'use client';

import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useDeleteSubject, useUpdateSubject, type SchoolSubject } from '@/lib/api/subjects';
import { useToast } from '@/lib/ui/use-toast';

interface RemoveSubjectDialogProps {
  subject: SchoolSubject;
  onRefused: (error: unknown) => void;
  onClose: () => void;
}

/** Deletes a subject that nothing uses; archives one that has tests or homework. */
export function RemoveSubjectDialog({
  subject: { id, name, isUsed },
  onRefused,
  onClose,
}: RemoveSubjectDialogProps): JSX.Element {
  const t = useTranslations('subjects');
  const tCommon = useTranslations('common');
  const update = useUpdateSubject();
  const remove = useDeleteSubject();
  const toast = useToast();
  const then = (done: string) => ({
    onSuccess: () => toast.success(done),
    onError: onRefused,
    onSettled: onClose,
  });

  if (isUsed) {
    return (
      <ConfirmDialog
        open
        title={t('archiveQuestion', { name })}
        description={t('archiveText')}
        confirmLabel={t('archive')}
        loading={update.isPending}
        onConfirm={() => update.mutate({ id, archived: true }, then(t('archived')))}
        onCancel={onClose}
      />
    );
  }
  return (
    <ConfirmDialog
      open
      title={tCommon('deleteNamed', { name })}
      description={t('removeText')}
      confirmLabel={tCommon('delete')}
      destructive
      loading={remove.isPending}
      onConfirm={() => remove.mutate(id, then(t('removed')))}
      onCancel={onClose}
    />
  );
}
