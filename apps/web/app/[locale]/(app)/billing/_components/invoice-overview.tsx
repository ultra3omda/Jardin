'use client';

import { useState } from 'react';

import type { InvoiceFilter } from '@/lib/billing/invoice-filters';

import { InvoiceList } from './invoice-list';
import { InvoiceTotals } from './invoice-totals';

/** The state the API calls late: what the figure « En retard » adds up, invoice for invoice. */
const LATE: InvoiceFilter = 'OVERDUE';

/**
 * The totals of the school above its invoices. The figure of what is late leads to the late
 * invoices, and to nothing else: the list opens again on them alone, as it does from the
 * dashboard, so that what it shows adds up to the figure.
 */
export function InvoiceOverview({ firstFilter }: { firstFilter?: InvoiceFilter | '' }) {
  // Counted, so that asking twice opens the list twice: a search typed since is cleared again.
  const [lateAsked, setLateAsked] = useState(0);
  return (
    <>
      <InvoiceTotals onShowLate={() => setLateAsked((asked) => asked + 1)} />
      <InvoiceList key={lateAsked} firstFilter={lateAsked > 0 ? LATE : firstFilter} />
    </>
  );
}
