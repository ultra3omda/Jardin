'use client';

import { useTranslations } from 'next-intl';

import { invoicePdfPath, type Invoice } from '@/lib/api/billing';
import { numberOf } from '@/lib/billing/invoice-name';

import { DownloadPdf } from './download-pdf';

/** The invoice on paper, for the direction and for the family it is sent to. */
export function InvoicePdf({ invoice }: { invoice: Invoice }) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  return (
    <DownloadPdf
      variant="outline"
      path={invoicePdfPath(invoice.id)}
      name={t('invoiceNumber', { number: numberOf(invoice) })}
      label={tCommon('downloadPdf')}
      notDownloaded={tCommon('pdfNotDownloaded')}
    />
  );
}
