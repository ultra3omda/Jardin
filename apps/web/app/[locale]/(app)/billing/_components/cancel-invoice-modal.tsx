'use client';

import { useTranslations } from 'next-intl';

import { QuestionModal } from '@/components/crud/question-modal';
import { cancelInvoice, type Invoice } from '@/lib/api/billing';
import { useInvoiceNumber } from '@/lib/billing/use-invoice-number';

/** Asks before cancelling an invoice: the parents are told, and nothing brings it back. */
export function CancelInvoiceModal({
  invoice,
  onClose,
}: {
  invoice: Invoice;
  onClose: () => void;
}) {
  const t = useTranslations('invoices');
  const numberOf = useInvoiceNumber();
  return (
    <QuestionModal
      question={t('cancelQuestion', { number: numberOf(invoice) })}
      consequence={t('cancelText')}
      action={t('cancel')}
      act={(token) => cancelInvoice(token, invoice.id)}
      done={t('cancelled')}
      notDone={t('notCancelled')}
      onClose={onClose}
    />
  );
}
