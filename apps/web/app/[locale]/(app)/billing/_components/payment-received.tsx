'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { DownloadPdf } from '@/components/billing/download-pdf';
import { Button } from '@/components/ui/button';
import { ModalActions } from '@/components/ui/modal';
import { receiptPath, type Invoice, type InvoicePayment } from '@/lib/api/billing';
import { numberOf } from '@/lib/billing/invoice-name';
import { useInvoiceNumber } from '@/lib/billing/use-invoice-number';
import { useFormats } from '@/lib/i18n/use-formats';

interface Props {
  before: Invoice;
  after: Invoice;
  onClose: () => void;
}

/** The payment that was just recorded: the one that was not there before. */
function lastOf({ before, after }: Pick<Props, 'before' | 'after'>): InvoicePayment | undefined {
  const known = new Set(before.payments.map(({ id }) => id));
  return after.payments.filter(({ id }) => !known.has(id)).at(-1);
}

export function PaymentReceived({ before, after, onClose }: Props) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { dayOf, money } = useFormats();
  const { balance, currency } = after;
  const number = useInvoiceNumber()(after);
  const payment = lastOf({ before, after });

  // The form that had the focus is gone: this is read next.
  const news = useRef<HTMLDivElement>(null);
  useEffect(() => news.current?.focus(), []);

  return (
    <div className="space-y-4">
      <div ref={news} tabIndex={-1} className="space-y-2 text-sm focus:outline-none">
        {payment && (
          <p>{t('receivedAmount', { amount: money(payment.amount, currency), number })}</p>
        )}
        <p>{balance > 0 ? t('stillLeft', { amount: money(balance, currency) }) : t('settled')}</p>
        {payment?.method === 'cash' && payment.isInTill === false && <p>{t('outOfTill')}</p>}
      </div>
      <ModalActions>
        <Button type="button" variant="outline" onClick={onClose}>
          {tCommon('close')}
        </Button>
        {payment && (
          <DownloadPdf
            path={receiptPath(after.id, payment.id)}
            name={t('receiptName', { day: dayOf(payment.paidAt), number: numberOf(after) })}
            label={t('receipt')}
            notDownloaded={t('receiptNotDownloaded')}
          />
        )}
      </ModalActions>
    </div>
  );
}
