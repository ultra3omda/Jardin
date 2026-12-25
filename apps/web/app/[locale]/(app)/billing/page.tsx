import { INVOICE_FILTERS } from '@/lib/billing/invoice-filters';

import { BillingClient } from './billing-client';

export const dynamic = 'force-dynamic';

interface Props {
  /** `?status=OVERDUE` opens on the late invoices: the dashboard leads there. */
  searchParams: { status?: string | string[] };
}

export default function BillingPage({ searchParams }: Props) {
  const asked = INVOICE_FILTERS.find((filter) => filter === searchParams.status);
  return <BillingClient firstFilter={asked} />;
}
