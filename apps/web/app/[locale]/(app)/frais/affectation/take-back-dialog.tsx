'use client';

import { useTranslations } from 'next-intl';

import { useSendOnce } from '@/components/crud/use-send-once';
import { WriteFailed } from '@/components/crud/write-failed';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import { Modal, ModalActions } from '@/components/ui/modal';
import { useFeeInvoices, type FeeInvoices } from '@/lib/api/fee-invoices';
import { takeFeeBack, useFeeWrite, type FeeAssignment, type FeeTakenBack } from '@/lib/api/fees';
import { mayBeRecorded } from '@/lib/api/money-write';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { sumOf } from '@/lib/billing/parent-stats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import type { Outcome } from './left-to-invoice';
import { TakenWithIt } from './taken-with-it';
import { wayOutOf, WhyItStays } from './why-it-stays';

interface Props {
  assignment: FeeAssignment;
  /** What may be left to do once something was paid. */
  onChangeInstead: () => void;
  /** Says what became of its invoices, and closes this window. */
  onTakenBack: (outcome: Outcome) => void;
  onClose: () => void;
}

/**
 * Asks before a fee is taken back from a pupil, and says what goes with it: the invoices the
 * family holds. What was paid stays, so the fee does too: the window then gives the way to ask
 * for nothing more.
 */
export function TakeBackDialog({ assignment, onChangeInstead, onTakenBack, onClose }: Props) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const errorMessage = useErrorMessage();
  const { known, reading, isPending, error, takeBack } = useTakeBack(assignment, onTakenBack);
  const wayOut = known ? wayOutOf(known, assignment) : null;
  const isAsked = known !== undefined && wayOut === null;
  const isUnread = !known && reading.isLoadingError;
  return (
    <Modal
      open
      size="sm"
      title={t('takeBack.question', { fee: assignment.feeName, name: assignment.studentName })}
      description={
        !isUnread && (
          <span role="status" aria-busy={!known}>
            {!known && tCommon('loading')}
            {known && isAsked && <TakenWithIt known={known} />}
            {known && wayOut && <WhyItStays known={known} wayOut={wayOut} />}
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
      {isAsked && (
        <WriteFailed what={t('takeBack.notDone')} maybe={t('takeBack.maybeDone')} error={error} />
      )}
      <ModalActions>
        <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
          {tCommon(wayOut ? 'close' : 'back')}
        </Button>
        {isAsked && <Confirm known={known} isPending={isPending} onConfirm={takeBack} />}
        {wayOut === 'lowerAmount' && (
          <Button type="button" onClick={onChangeInstead}>
            {t('change.action')}
          </Button>
        )}
      </ModalActions>
    </Modal>
  );
}

interface ConfirmProps {
  known: FeeInvoices;
  isPending: boolean;
  onConfirm: (withInvoices: boolean) => void;
}

/** Names what goes, and sends it: the invoices only go if the direction knew of them. */
function Confirm({ known, isPending, onConfirm }: ConfirmProps) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const count = known.invoices.length;
  const action = count > 0 ? t('takeBack.withInvoices', { count }) : t('takeBack.action');
  return (
    <Button
      type="button"
      variant="destructive"
      disabled={isPending}
      onClick={() => onConfirm(count > 0)}
    >
      {isPending ? tCommon('pleaseWait') : action}
    </Button>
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

/**
 * A first request may have taken it back while its answer was lost, or because the browser sent it
 * twice. The second one finds nothing to cancel: what became of the invoices is then what the
 * window had announced.
 */
function outcomeOf(answer: FeeTakenBack, { invoices, otherFees }: FeeInvoices): Outcome {
  if (answer.invoices > 0 || invoices.length === 0) return answer;
  const leftToInvoice = sumOf(otherFees.map(({ amount }) => amount));
  return { invoices: invoices.length, leftToInvoice, lateToInvoice: null };
}

function useTakeBack(
  { id, paidAmount, installments }: FeeAssignment,
  onTakenBack: (outcome: Outcome) => void,
) {
  const { mutateAsync, isPending, error } = useFeeWrite(takeFeeBack);
  const isToRead = paidAmount > 0 || installments.some(({ invoiceId }) => invoiceId !== null);
  const reading = useFeeInvoices(id, { enabled: isToRead });
  // Something changed since the list was read: an invoice, or a payment.
  const isRefused = error !== null && !mayBeRecorded(error);
  const known = reading.data ?? (isToRead || isRefused ? undefined : ON_NO_INVOICE);
  const takeBack = useSendOnce(async (withInvoices: boolean) => {
    const readAgain = (failure: unknown) => {
      if (!mayBeRecorded(failure)) void reading.refetch();
    };
    const answer = await mutateAsync({ id, withInvoices }, { onError: readAgain });
    onTakenBack(outcomeOf(answer, known ?? ON_NO_INVOICE));
  });
  return { known, reading, isPending, error, takeBack };
}
