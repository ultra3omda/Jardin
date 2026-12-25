'use client';

import { useTranslations } from 'next-intl';

import { PageHeader } from '@/components/ui/page-header';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { InvoiceList } from '../billing/_components/invoice-list';
import { InvoiceTotals } from '../billing/_components/invoice-totals';
import { FamilyInvoices } from './family-invoices';

/** What a family has to pay; for the direction, the invoices that wait for a payment. */
export default function PaymentsPage() {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  return isParent ? <FamilyInvoices /> : <AwaitedPayments />;
}

function AwaitedPayments() {
  const t = useTranslations('invoices');
  return (
    <div className="space-y-6">
      <PageHeader title={t('paymentsTitle')} description={t('paymentsText')} />
      <InvoiceTotals />
      <InvoiceList firstFilter="UNPAID" />
    </div>
  );
}
