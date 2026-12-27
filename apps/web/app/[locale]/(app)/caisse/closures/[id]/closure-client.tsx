'use client';

import { ArrowDownToLine, ArrowUpFromLine, Scale, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Figures } from '@/components/billing/figures';
import { MovementTable } from '@/components/till/movement-table';
import { TillGap } from '@/components/till/till-gap';
import { TillHistory } from '@/components/till/till-history';
import { BackLink } from '@/components/ui/back-link';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { PageHeader } from '@/components/ui/page-header';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { ApiError } from '@/lib/api/api-error';
import { useClosure, type ClosureDetail } from '@/lib/api/cash-register';
import { useFormats } from '@/lib/i18n/use-formats';

const NOT_FOUND = 404;

/** A till that was closed: who did it, what was counted, and every movement of the day. */
export function ClosureClient({ id }: { id: string }) {
  const t = useTranslations('caisse');
  const { data: closure, isPending, error, refetch } = useClosure(id);

  return (
    <div className="space-y-6">
      <BackLink href="/caisse/closures" label={t('closuresTitle')} />
      {isPending ? (
        <TableSkeleton rows={4} cols={4} />
      ) : closure ? (
        <ClosureView closure={closure} />
      ) : error instanceof ApiError && error.status === NOT_FOUND ? (
        <EmptyState
          icon={<Wallet className="h-8 w-8" />}
          title={t('closureNotFound')}
          description={t('closureNotFoundText')}
        />
      ) : (
        <ErrorRetry message={t('closureNotLoaded')} onRetry={() => void refetch()} />
      )}
    </div>
  );
}

function ClosureView({ closure }: { closure: ClosureDetail }) {
  const t = useTranslations('caisse');
  const tCommon = useTranslations('common');
  const { dayOf, money } = useFormats();
  const { openedAt, closedAt, expectedAmount, countedAmount, variance } = closure;
  const known = (amount: number | null) => (amount === null ? t('unknown') : money(amount));

  return (
    <>
      <PageHeader title={t('closure', { day: dayOf(closedAt ?? openedAt) })} />
      <TillHistory till={closure} />
      <Figures
        label={t('figures')}
        figures={[
          { label: t('float'), icon: Wallet, value: money(closure.openingFloat) },
          { label: t('totals.INCOME'), icon: ArrowDownToLine, value: money(closure.totalIncome) },
          { label: t('totals.EXPENSE'), icon: ArrowUpFromLine, value: money(closure.totalExpense) },
          { label: t('expected'), icon: Scale, value: known(expectedAmount) },
        ]}
      />
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
        {tCommon('labelled', { label: t('counted'), value: known(countedAmount) })}
        <TillGap variance={variance} />
      </p>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">{t('movements')}</h2>
        <MovementTable movements={closure.movements} />
      </section>
    </>
  );
}
