import { useTranslation } from 'react-i18next';

import { receiptPath, type Invoice, type Payment } from '@/lib/api/billing';
import { savesDocuments } from '@/lib/api/documents';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { paymentDay } from '@/lib/billing/invoice-words';
import { PdfButton } from './pdf-button';

/** The receipt of a payment, for the direction and for the family that paid. */
export function ReceiptButton({ invoice, payment }: { invoice: Invoice; payment: Payment }) {
  const { t } = useTranslation();
  const zone = useSchoolTimeZone();
  const isSaved = savesDocuments();
  const label = t(isSaved ? 'payments.receipt' : 'payments.openReceipt');
  return (
    <PdfButton
      path={receiptPath(invoice.id, payment.id)}
      fileName={`recu-${invoice.number ?? payment.id}`}
      label={label}
      spoken={t('common.labelled', { label, value: paymentDay(payment, zone) })}
      problem={t(isSaved ? 'payments.receiptNotDownloaded' : 'payments.receiptNotOpened')}
    />
  );
}
