'use client';

import { ReceiptText, HandCoins, Hourglass, CalendarClock } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Figures, FiguresSkeleton } from '@/components/billing/figures';
import { ErrorRetry } from '@/components/ui/error-retry';
import { useInvoiceTotals } from '@/lib/api/billing';
import { useFormats } from '@/lib/i18n/use-formats';
import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';

interface Props {
  /** Narrows the list under the totals to the late invoices; left out, the figure is only read. */
  onShowLate?: () => void;
}

/** What the school has billed and received. When it does not load, it says so: never zeros. */
export function InvoiceTotals({ onShowLate }: Props) {
  const t = useTranslations('invoices');
  const { money } = useFormats();
  const { data: totals, isLoading, refetch } = useInvoiceTotals();
  // A quick answer shows no skeleton, and one that has appeared stays long enough to be seen.
  const isSkeletonShown = useDelayedFlag(isLoading);

  if (isLoading || isSkeletonShown) return <FiguresSkeleton isShown={isSkeletonShown} />;
  if (!totals) return <ErrorRetry message={t('figuresNotLoaded')} onRetry={refetch} />;
  // Only what is late asks for something, and only when something is.
  const hasLate = totals.overdueCount > 0;
  return (
    <Figures
      label={t('figures')}
      figures={[
        { label: t('billed'), icon: ReceiptText, value: money(totals.totalBilled) },
        { label: t('received'), icon: HandCoins, value: money(totals.totalPaid) },
        {
          label: t('awaited'),
          icon: Hourglass,
          value: money(totals.totalPending),
          note: t('count', { count: totals.pendingCount }),
        },
        {
          label: t('late'),
          icon: CalendarClock,
          value: money(totals.totalOverdue),
          note: t('count', { count: totals.overdueCount }),
          role: hasLate ? 'negative' : undefined,
          show:
            hasLate && onShowLate
              ? { label: t('showLate', { count: totals.overdueCount }), onShow: onShowLate }
              : undefined,
        },
      ]}
    />
  );
}
