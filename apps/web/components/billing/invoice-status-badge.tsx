'use client';

import { useTranslations } from 'next-intl';

import { StatusChip, type StatusChipProps } from '@/components/ui/status-chip';
import type { Invoice } from '@/lib/api/billing';

interface Props extends Pick<Invoice, 'status' | 'isOverdue'> {
  /** `md` alone at the top of the page of an invoice. */
  size?: StatusChipProps['size'];
}

/**
 * Where an invoice stands, with the shape and the colour of what it means (`STATUS_ROLE.invoice`).
 * One that is late and paid in part says both: they call for different words. « Late » is not a
 * state that is kept: it comes with the invoice, computed by the API for the day it is.
 */
export function InvoiceStatusBadge({ status, isOverdue, size }: Props) {
  const t = useTranslations('invoices.status');
  const said = isOverdue && status === 'PENDING' ? [] : [status];
  return (
    <span className="inline-flex flex-wrap gap-1">
      {[...said, ...(isOverdue ? (['OVERDUE'] as const) : [])].map((state) => (
        <StatusChip key={state} domain="invoice" value={state} size={size}>
          {t(state)}
        </StatusChip>
      ))}
    </span>
  );
}
