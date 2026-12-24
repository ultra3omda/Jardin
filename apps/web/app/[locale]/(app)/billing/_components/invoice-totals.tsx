'use client';

import { useTranslations } from 'next-intl';

import { Figures } from '@/components/billing/figures';
import { ErrorRetry } from '@/components/ui/error-retry';
import { KpiSkeleton } from '@/components/ui/kpi-skeleton';
import { useInvoiceTotals } from '@/lib/api/billing';
import { useFormats } from '@/lib/i18n/use-formats';

/** What the school has billed and received. When it does not load, it says so: never zeros. */
export function InvoiceTotals() {
  const t = useTranslations('invoices');
  const { money } = useFormats();
  const { data: totals, isLoading, refetch } = useInvoiceTotals();

  if (isLoading) return <KpiSkeleton />;
  if (!totals) return <ErrorRetry message={t('figuresNotLoaded')} onRetry={refetch} />;
  return (
    <Figures
      label={t('figures')}
      figures={[
        { label: t('billed'), value: money(totals.totalBilled) },
        { label: t('received'), value: money(totals.totalPaid) },
        {
          label: t('awaited'),
          value: money(totals.totalPending),
          note: t('count', { count: totals.pendingCount }),
        },
        {
          label: t('late'),
          value: money(totals.totalOverdue),
          note: t('count', { count: totals.overdueCount }),
        },
      ]}
    />
  );
}
