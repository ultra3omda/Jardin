'use client';

import { useTranslations } from 'next-intl';

import type { Invoice, InvoiceStatus } from '@/lib/api/billing';

import { StateBadge, type StateTone } from './state-badge';

const TONES: Record<InvoiceStatus | 'OVERDUE', StateTone> = {
  PENDING: 'waiting',
  PARTIAL: 'partly',
  PAID: 'paid',
  OVERDUE: 'late',
  CANCELLED: 'over',
};

/** Where an invoice stands. One that is late and paid in part says both: they call for different words. */
export function InvoiceStatusBadge({ status, isOverdue }: Pick<Invoice, 'status' | 'isOverdue'>) {
  const t = useTranslations('invoices.status');
  const said = isOverdue && status === 'PENDING' ? [] : [status];
  return (
    <span className="inline-flex flex-wrap gap-1">
      {[...said, ...(isOverdue ? (['OVERDUE'] as const) : [])].map((state) => (
        <StateBadge key={state} tone={TONES[state]}>
          {t(state)}
        </StateBadge>
      ))}
    </span>
  );
}
