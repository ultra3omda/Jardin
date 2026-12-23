'use client';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  useDeleteGradePeriod,
  useUpdateGradePeriod,
  type GradePeriod,
} from '@/lib/api/grade-periods';
import { useToast } from '@/lib/ui/use-toast';

export type TermAction = 'close' | 'reopen' | 'delete';

const TEXTS: Record<TermAction, { label: string; consequence: string; done: string }> = {
  close: {
    label: 'Clôturer',
    consequence:
      'Ses évaluations et ses notes ne pourront plus être modifiées. Vous pourrez la rouvrir si une correction est nécessaire.',
    done: 'Période clôturée.',
  },
  reopen: {
    label: 'Rouvrir',
    consequence:
      'Ses notes pourront de nouveau être modifiées. Un bulletin déjà généré ne change que si vous le générez à nouveau. La réouverture est enregistrée à votre nom.',
    done: 'Période rouverte.',
  },
  delete: {
    label: 'Supprimer',
    consequence:
      'Seule une période sans évaluation ni bulletin peut être supprimée. La suppression est définitive.',
    done: 'Période supprimée.',
  },
};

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
  const { label, consequence, done } = TEXTS[action];
  const then = {
    onSuccess: () => toast.success(done),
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
      title={`${label} « ${term.name} ${term.schoolYear} » ?`}
      description={consequence}
      confirmLabel={label}
      destructive={action === 'delete'}
      loading={update.isPending || remove.isPending}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}
