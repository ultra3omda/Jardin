'use client';

import { useTranslations } from 'next-intl';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { SearchableList } from '@/components/crud/searchable-list';
import { TillGap } from '@/components/till/till-gap';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import { CLOSURES_KEY, listClosures, type Closure } from '@/lib/api/cash-register';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

/** Every till that was closed, the latest first: what it should have held, and what it held. */
export function ClosuresClient() {
  const t = useTranslations('caisse');
  const tCommon = useTranslations('common');
  const list = usePagedList(CLOSURES_KEY, listClosures);
  return (
    <SearchableList
      list={list}
      title={t('closuresTitle')}
      description={t('closuresText')}
      counted={(count) => t('closureCount', { count })}
      errorMessage={t('closuresNotLoaded')}
      emptyTitle={t('noClosure')}
      emptyDescription={t('noClosureText')}
      skeletonCols={5}
    >
      <DataTable
        label={t('closuresTitle')}
        columns={[
          { name: t('closedDay') },
          { name: t('closer') },
          { name: t('expected'), isNumber: true },
          { name: t('counted'), isNumber: true },
          { name: t('difference'), isNumber: true },
          { name: tCommon('actions'), isActions: true },
        ]}
      >
        {list.items.map((closure) => (
          <ClosureRow key={closure.id} closure={closure} />
        ))}
      </DataTable>
    </SearchableList>
  );
}

function ClosureRow({ closure }: { closure: Closure }) {
  const t = useTranslations('caisse');
  const tCommon = useTranslations('common');
  const { moment, money } = useFormats();
  const { id, openedAt, closedAt, closedByName, expectedAmount, countedAmount, variance } = closure;
  const closed = moment(closedAt ?? openedAt);
  const known = (amount: number | null) => (amount === null ? t('unknown') : money(amount));

  return (
    <DataRow>
      <DataCell className="whitespace-nowrap">{closed}</DataCell>
      <DataCell>{closedByName ?? t('unknown')}</DataCell>
      <DataCell isNumber>{known(expectedAmount)}</DataCell>
      <DataCell isNumber>{known(countedAmount)}</DataCell>
      <DataCell isNumber>
        <TillGap variance={variance} />
      </DataCell>
      <DataCell className="text-end">
        <Button asChild variant="outline" size="sm">
          <Link
            href={`/caisse/closures/${id}`}
            aria-label={tCommon('labelled', { label: t('view'), value: closed })}
          >
            {t('view')}
          </Link>
        </Button>
      </DataCell>
    </DataRow>
  );
}
