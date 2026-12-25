'use client';

import { useTranslations } from 'next-intl';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { takeFeeBack, useFeeWrite, type FeeAssignment } from '@/lib/api/fees';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';

interface Props {
  assignment: FeeAssignment;
  /** What is left to do once something was paid. */
  onChangeInstead: () => void;
  onClose: () => void;
}

/**
 * Asks before a fee is taken back from a pupil, and says what goes with it: the invoice the
 * family holds. What was paid stays, so the fee does too: only its amount may change.
 */
export function TakeBackDialog({ assignment, onChangeInstead, onClose }: Props) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const { isPending, takeBack } = useTakeBack(onClose);
  const { id, studentName, feeName, paidAmount, installments } = assignment;
  const title = t('takeBack.question', { fee: feeName, name: studentName });

  if (paidAmount > 0) {
    return (
      <ConfirmDialog
        open
        title={title}
        description={t('takeBack.paidText', { amount: money(paidAmount) })}
        confirmLabel={t('change.action')}
        cancelLabel={tCommon('close')}
        onConfirm={onChangeInstead}
        onCancel={onClose}
      />
    );
  }
  const invoiceIds = [...new Set(installments.flatMap(({ invoiceId }) => invoiceId ?? []))];
  const isInvoiced = invoiceIds.length > 0;
  return (
    <ConfirmDialog
      open
      title={title}
      description={t(isInvoiced ? 'takeBack.invoicedText' : 'takeBack.text')}
      confirmLabel={t(isInvoiced ? 'takeBack.withInvoice' : 'takeBack.action')}
      destructive
      loading={isPending}
      onConfirm={() => takeBack({ id, invoiceIds })}
      onCancel={onClose}
    />
  );
}

function useTakeBack(onDone: () => void) {
  const t = useSchoolTexts('fees');
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const { isPending, mutate } = useFeeWrite(takeFeeBack);
  const takeBack = (asked: Parameters<typeof takeFeeBack>[1]) =>
    mutate(asked, {
      onSuccess: () => {
        toast.success(t('takeBack.done'));
        onDone();
      },
      // The question stays, to try again.
      onError: (error) => toast.error(`${t('takeBack.notDone')} ${errorMessage(error)}`),
    });
  return { isPending, takeBack };
}
