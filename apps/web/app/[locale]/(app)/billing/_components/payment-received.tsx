'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { DownloadPdf } from '@/components/billing/download-pdf';
import { Button } from '@/components/ui/button';
import { ModalActions } from '@/components/ui/modal';
import { receiptPath } from '@/lib/api/billing';
import { numberOf } from '@/lib/billing/invoice-name';
import type { Received } from '@/lib/billing/receive-payment';
import { useInvoiceNumber } from '@/lib/billing/use-invoice-number';
import { useFormats } from '@/lib/i18n/use-formats';

interface Props extends Received {
  onClose: () => void;
}

/** What was just recorded, what is left to pay, and the receipt for the family. */
export function PaymentReceived({ invoice, payment, isCountedOnce, onClose }: Props) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { dayOf, money } = useFormats();
  const { balance, currency } = invoice;
  const number = useInvoiceNumber()(invoice);

  // The form that had the focus is gone: this is read next.
  const news = useRef<HTMLDivElement>(null);
  useEffect(() => news.current?.focus(), []);

  return (
    <div className="space-y-4">
      <div ref={news} tabIndex={-1} className="space-y-2 text-sm focus:outline-none">
        {payment && (
          <p>{t('receivedAmount', { amount: money(payment.amount, currency), number })}</p>
        )}
        {isCountedOnce && <p>{t('countedOnce')}</p>}
        <p>{balance > 0 ? t('stillLeft', { amount: money(balance, currency) }) : t('settled')}</p>
        {payment?.method === 'cash' && payment.isInTill === false && <p>{t('outOfTill')}</p>}
      </div>
      <ModalActions>
        <Button type="button" variant="outline" onClick={onClose}>
          {tCommon('close')}
        </Button>
        {payment && (
          <DownloadPdf
            path={receiptPath(invoice.id, payment.id)}
            name={t('receiptName', { day: dayOf(payment.paidAt), number: numberOf(invoice) })}
            label={t('receipt')}
            notDownloaded={t('receiptNotDownloaded')}
          />
        )}
      </ModalActions>
    </div>
  );
}
