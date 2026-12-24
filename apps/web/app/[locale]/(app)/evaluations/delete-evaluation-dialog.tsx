'use client';

import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useDeleteEvaluation, type Evaluation } from '@/lib/api/evaluations';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { useToast } from '@/lib/ui/use-toast';

interface DeleteEvaluationDialogProps {
  evaluation: Evaluation;
  onClose: () => void;
}

export function DeleteEvaluationDialog({
  evaluation,
  onClose,
}: DeleteEvaluationDialogProps): JSX.Element {
  const t = useTranslations('evaluations');
  const tCommon = useTranslations('common');
  const { list } = useFormats();
  const { title, className, subjectName, gradeCount: count } = evaluation;
  const lost = count === 0 ? t('withoutMarks') : t('removeText', { count });
  const remove = useDeleteEvaluation();
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const confirm = () =>
    remove.mutate(evaluation.id, {
      onSuccess: () => toast.success(t('removed')),
      onError: (error) => toast.error(errorMessage(error)),
      onSettled: onClose,
    });

  return (
    <ConfirmDialog
      open
      title={tCommon('deleteNamed', { name: title })}
      description={`${list([className, subjectName])}. ${lost}`}
      confirmLabel={tCommon('delete')}
      destructive
      loading={remove.isPending}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}
