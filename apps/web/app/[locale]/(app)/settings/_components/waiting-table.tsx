'use client';

import { useTranslations } from 'next-intl';

import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';

interface WaitingTableProps {
  rows: number;
  cols: number;
}

/**
 * The table that is coming. Its skeleton only appears once the wait is long enough to be seen:
 * a quick answer shows none, and the page still says that it is busy.
 */
export function WaitingTable({ rows, cols }: WaitingTableProps) {
  const t = useTranslations('common');
  const isShown = useDelayedFlag(true);
  if (isShown) return <TableSkeleton rows={rows} cols={cols} />;
  return <div role="status" aria-busy="true" aria-label={t('loadingData')} />;
}
