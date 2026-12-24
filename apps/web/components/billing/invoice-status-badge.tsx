'use client';

import { useTranslations } from 'next-intl';

import type { Invoice, InvoiceStatus } from '@/lib/api/billing';
import { cn } from '@/lib/utils';

const TONES: Record<InvoiceStatus | 'OVERDUE', string> = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  PARTIAL: 'bg-blue-100 text-blue-800',
  PAID: 'bg-green-100 text-green-800',
  OVERDUE: 'bg-red-100 text-red-800',
  CANCELLED: 'bg-slate-100 text-slate-700',
};

/** Where an invoice stands. One that is late and paid in part says both: they call for different words. */
export function InvoiceStatusBadge({ status, isOverdue }: Pick<Invoice, 'status' | 'isOverdue'>) {
  const t = useTranslations('invoices.status');
  const said = isOverdue && status === 'PENDING' ? [] : [status];
  return (
    <span className="inline-flex flex-wrap gap-1">
      {[...said, ...(isOverdue ? (['OVERDUE'] as const) : [])].map((state) => (
        <span
          key={state}
          className={cn(
            'inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
            TONES[state],
          )}
        >
          {t(state)}
        </span>
      ))}
    </span>
  );
}
