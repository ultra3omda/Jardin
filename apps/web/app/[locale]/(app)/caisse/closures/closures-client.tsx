'use client';

import { useTranslations } from 'next-intl';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { SearchableList } from '@/components/crud/searchable-list';
import { TillGap } from '@/components/till/till-gap';
import { RowLink, UnderName, WIDE_ONLY } from '@/components/ui/data-table';
import { CLOSURES_KEY, listClosures, type Closure } from '@/lib/api/cash-register';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

/** Every till that was closed, the latest first: what it should have held, and what it held. */
export function ClosuresClient() {
  const t = useTranslations('caisse');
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
          { name: t('closer'), className: WIDE_ONLY },
          { name: t('expected'), isNumber: true, className: WIDE_ONLY },
          { name: t('counted'), isNumber: true, className: WIDE_ONLY },
          { name: t('difference'), isNumber: true },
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
    // A click anywhere on the row opens the closure, with the movements of its day; its day is the
    // link that the keyboard and a screen reader find.
    <DataRow href={`/caisse/closures/${id}`}>
      <DataCell className="md:whitespace-nowrap">
        <RowLink label={tCommon('labelled', { label: t('view'), value: closed })}>{closed}</RowLink>
        <UnderName>
          <p>{closedByName ?? t('unknown')}</p>
          <p>{tCommon('labelled', { label: t('expected'), value: known(expectedAmount) })}</p>
          <p>{tCommon('labelled', { label: t('counted'), value: known(countedAmount) })}</p>
        </UnderName>
      </DataCell>
      <DataCell className={WIDE_ONLY}>{closedByName ?? t('unknown')}</DataCell>
      <DataCell isNumber className={WIDE_ONLY}>
        {known(expectedAmount)}
      </DataCell>
      <DataCell isNumber className={WIDE_ONLY}>
        {known(countedAmount)}
      </DataCell>
      <DataCell isNumber>
        <TillGap variance={variance} />
      </DataCell>
    </DataRow>
  );
}
