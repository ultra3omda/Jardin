'use client';

import { isPaymentMethod } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { Button } from '@/components/ui/button';
import { receiptPath, type Invoice, type InvoicePayment } from '@/lib/api/billing';
import { numberOf } from '@/lib/billing/invoice-name';
import { useFormats } from '@/lib/i18n/use-formats';

import { DownloadPdf } from './download-pdf';

interface Props {
  invoice: Invoice;
  onUndo?: (payment: InvoicePayment) => void;
}

/** What was received for an invoice, each payment with its receipt. */
export function PaymentHistory({ invoice, onUndo }: Props) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  if (invoice.payments.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('noPayment')}</p>;
  }
  return (
    <DataTable
      label={t('history')}
      columns={[
        { name: t('paidOn') },
        { name: t('method') },
        { name: t('amount'), isNumber: true },
        { name: tCommon('actions'), isActions: true },
      ]}
    >
      {invoice.payments.map((payment) => (
        <PaymentRow key={payment.id} invoice={invoice} payment={payment} onUndo={onUndo} />
      ))}
    </DataTable>
  );
}

function PaymentRow({ invoice, payment, onUndo }: Props & { payment: InvoicePayment }) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { dayOf, money } = useFormats();
  const day = dayOf(payment.paidAt);
  const about = (label: string) => tCommon('labelled', { label, value: day });

  return (
    <DataRow>
      <DataCell className="whitespace-nowrap">{day}</DataCell>
      <DataCell>
        <PaymentDetails payment={payment} />
      </DataCell>
      <DataCell isNumber>{money(payment.amount, invoice.currency)}</DataCell>
      <DataCell>
        <div className="flex justify-end gap-2">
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
      </DataCell>
    </DataRow>
  );
}

/** How it was paid, and what helps to find it again: its reference, and who recorded it. */
function PaymentDetails({ payment }: { payment: InvoicePayment }) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { method, reference, notes, recordedByName, isInTill } = payment;
  const details = [
    reference &&
      tCommon('labelled', {
        label: method === 'cheque' ? t('chequeNumber') : t('reference'),
        value: reference,
      }),
    recordedByName && t('recordedBy', { name: recordedByName }),
    method === 'cash' && isInTill === false && t('outOfTill'),
    notes,
  ].filter((detail): detail is string => Boolean(detail));

  return (
    <>
      <p>{isPaymentMethod(method) ? t(`methods.${method}`) : method}</p>
      {details.map((detail) => (
        <p key={detail} className="text-muted-foreground">
          {detail}
        </p>
      ))}
    </>
  );
}
