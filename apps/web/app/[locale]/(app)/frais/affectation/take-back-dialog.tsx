'use client';

import { useTranslations } from 'next-intl';

import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Modal, ModalActions } from '@/components/ui/modal';
import { useFeeInvoices, type FeeInvoices } from '@/lib/api/fee-invoices';
import { takeFeeBack, useFeeWrite, type FeeAssignment, type FeeTakenBack } from '@/lib/api/fees';
import { mayBeRecorded } from '@/lib/api/money-write';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { TakenWithIt } from './taken-with-it';

interface Props {
  assignment: FeeAssignment;
  /** What is left to do once something was paid. */
  onChangeInstead: () => void;
  /** Says what became of its invoices, and closes this window: its line may be gone by then. */
  onTakenBack: (outcome: FeeTakenBack) => void;
  onClose: () => void;
}

/**
 * Asks before a fee is taken back from a pupil, and says what goes with it: the invoices the
 * family holds. What was paid stays, so the fee does too: only its amount may change.
 */
export function TakeBackDialog({ assignment, onChangeInstead, onTakenBack, onClose }: Props) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const errorMessage = useErrorMessage();
  const { known, reading, isPending, error, takeBack } = useTakeBack(assignment, onTakenBack);
  const { studentName, feeName, paidAmount } = assignment;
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
  const isUnread = !known && reading.isLoadingError;
  const count = known?.invoices.length ?? 0;
  return (
    <Modal
      open
      size="sm"
      title={title}
      description={
        !isUnread && (
          <span role="status" aria-busy={!known}>
            {known ? <TakenWithIt known={known} /> : tCommon('loading')}
          </span>
        )
      }
      onClose={onClose}
      isBusy={isPending}
      closeButton={false}
    >
      {isUnread && (
        <ErrorRetry message={errorMessage(reading.error)} onRetry={() => void reading.refetch()} />
      )}
      {known && <NotSaved what={t('takeBack.notDone')} error={error} />}
      <ModalActions>
        <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
          {tCommon('back')}
        </Button>
        {known && (
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={() => takeBack(count > 0)}
          >
            {isPending
              ? tCommon('pleaseWait')
              : count > 0
                ? t('takeBack.withInvoices', { count })
                : t('takeBack.action')}
          </Button>
        )}
      </ModalActions>
    </Modal>
  );
}

/** What the line of a fee already says when it is on no invoice: there is nothing to read. */
const ON_NO_INVOICE: FeeInvoices = {
  invoices: [],
  otherFees: [],
  paidAmount: 0,
  lowestAmount: 0,
  parentsTold: false,
};

function useTakeBack(
  { id, installments }: FeeAssignment,
  onTakenBack: (outcome: FeeTakenBack) => void,
) {
  const { mutateAsync, isPending, error } = useFeeWrite(takeFeeBack);
  const isOnInvoices = installments.some(({ invoiceId }) => invoiceId !== null);
  const reading = useFeeInvoices(id, { enabled: isOnInvoices });
  // Something changed since the list was read: an invoice, or a payment.
  const isRefused = error !== null && !mayBeRecorded(error);
  const takeBack = useSendOnce(async (withInvoices: boolean) => {
    const readAgain = (failure: unknown) => {
      if (!mayBeRecorded(failure)) void reading.refetch();
    };
    onTakenBack(await mutateAsync({ id, withInvoices }, { onError: readAgain }));
  });
  const known = reading.data ?? (isOnInvoices || isRefused ? undefined : ON_NO_INVOICE);
  return { known, reading, isPending, error, takeBack };
}
