'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { WrittenText } from '@/components/ui/written-text';
import { receiptPath, type Invoice, type InvoicePayment } from '@/lib/api/billing';
import { numberOf } from '@/lib/billing/invoice-name';
import { usePaymentWords } from '@/lib/billing/use-payment-words';
import { useFormats } from '@/lib/i18n/use-formats';

import { DownloadPdf } from './download-pdf';

interface Props {
  invoice: Invoice;
  onUndo?: (payment: InvoicePayment) => void;
}

/**
 * What was received for an invoice, as a dated thread: each payment at its day, with its receipt.
 * A list and not a table: on the phone of a parent, the receipt would be the column that is out
 * of sight.
 */
export function PaymentHistory({ invoice, onUndo }: Props) {
  const t = useTranslations('invoices');
  if (invoice.payments.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('noPayment')}</p>;
  }
  return (
    // The line of the thread runs down the start of the list; each payment hangs a point on it.
    <ul aria-label={t('history')} className="ms-1.5 border-s border-hairline text-sm">
      {invoice.payments.map((payment) => (
        <PaymentRow key={payment.id} invoice={invoice} payment={payment} onUndo={onUndo} />
      ))}
    </ul>
  );
}

function PaymentRow({ invoice, payment, onUndo }: Props & { payment: InvoicePayment }) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { dayOf, money } = useFormats();
  const day = dayOf(payment.paidAt);
  const about = (label: string) => tCommon('labelled', { label, value: day });

  return (
    <li className="relative grid grid-cols-[1fr_auto] items-start gap-x-4 gap-y-2 py-3 ps-6 md:grid-cols-[6rem_1fr_auto_auto] md:gap-x-6">
      <span
        aria-hidden="true"
        className="absolute -start-[5px] top-[1.125rem] h-2.5 w-2.5 rounded-full bg-positive-dot ring-4 ring-page"
      />
      <p className="tabular-nums text-muted-foreground">{day}</p>
      <p className="font-semibold tabular-nums text-foreground md:order-2">
        {money(payment.amount, invoice.currency)}
      </p>
      <div className="col-span-2 min-w-0 break-words md:order-1 md:col-span-1">
        <PaymentDetails payment={payment} />
      </div>
      <div className="col-span-2 flex flex-wrap gap-2 md:order-3 md:col-span-1">
        <DownloadPdf
          variant="outline"
          size="sm"
          path={receiptPath(invoice.id, payment.id)}
          name={t('receiptName', { day, number: numberOf(invoice) })}
          label={t('receipt')}
          aria-label={about(t('receipt'))}
          notDownloaded={t('receiptNotDownloaded')}
        />
        {onUndo && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={about(t('undo'))}
            onClick={() => onUndo(payment)}
          >
            {t('undo')}
          </Button>
        )}
      </div>
    </li>
  );
}

/** How it was paid, and what helps to find it again: its reference, and who recorded it. */
function PaymentDetails({ payment }: { payment: InvoicePayment }) {
  const t = useTranslations('invoices');
  const { methodOf, referenceOf } = usePaymentWords();
  const { method, reference, notes, recordedByName, isInTill } = payment;
  const details = [
    reference && referenceOf(method, reference),
    recordedByName && t('recordedBy', { name: recordedByName }),
    method === 'cash' && isInTill === false && t('outOfTill'),
  ].filter((detail): detail is string => Boolean(detail));

  return (
    <>
      <p className="text-foreground">{methodOf(method)}</p>
      {details.map((detail) => (
        <p key={detail} className="text-muted-foreground">
          {detail}
        </p>
      ))}
      {notes && <WrittenText className="text-muted-foreground">{notes}</WrittenText>}
    </>
  );
}
