'use client';

import { useTranslations } from 'next-intl';

import { InvoiceMissing } from '@/components/billing/invoice-missing';
import { InvoicePdf } from '@/components/billing/invoice-pdf';
import { InvoiceView } from '@/components/billing/invoice-view';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useMyInvoices } from '@/lib/api/billing';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { InvoiceClient } from '../../billing/[id]/invoice-client';

const LIST = '/payments';

/** Where the notification of an invoice or of a payment leads, whoever receives it. */
export default function InvoiceOfNotificationPage({ params }: { params: { id: string } }) {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  return isParent ? <FamilyInvoice id={params.id} /> : <InvoiceClient id={params.id} />;
}

/** One invoice of the children of a parent: to read, to print, with the receipts. */
function FamilyInvoice({ id }: { id: string }) {
  const t = useTranslations('invoices');
  const { data: invoices, isLoading, error, refetch } = useMyInvoices();
  if (isLoading) return <TableSkeleton rows={4} cols={4} />;

  const invoice = invoices?.items.find((one) => one.id === id);
  if (!invoice) return <InvoiceMissing error={error} listHref={LIST} onRetry={refetch} />;
  return (
    <InvoiceView
      invoice={invoice}
      back={{ href: LIST, label: t('paymentsTitle') }}
      actions={<InvoicePdf invoice={invoice} />}
    />
  );
}
