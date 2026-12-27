'use client';

import { useTranslations } from 'next-intl';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { UnderName, WIDE_ONLY } from '@/components/ui/data-table';
import type { CashMovement } from '@/lib/api/cash-register';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

/** A phone has room for one column of amounts: each then says whether it came in or went out. */
const PHONE_ONLY = 'md:hidden';

/** The movements of a till as a cash book writes them: what came in and what went out, side by side. */
export function MovementTable({ movements }: { movements: CashMovement[] }) {
  const t = useTranslations('caisse');
  const tFields = useTranslations('fields');
  const { moment, money } = useFormats();
  if (movements.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('noMovement')}</p>;
  }
  return (
    <DataTable
      label={t('movements')}
      columns={[
        { name: tFields('dateAndTime'), className: WIDE_ONLY },
        { name: t('label') },
        { name: t('totals.INCOME'), isNumber: true, className: WIDE_ONLY },
        { name: t('totals.EXPENSE'), isNumber: true, className: WIDE_ONLY },
        { name: t('amount'), isNumber: true, className: PHONE_ONLY },
      ]}
    >
      {movements.map(({ id, kind, amount, label, createdAt, createdByName }) => (
        <DataRow key={id}>
          <DataCell className={cn(WIDE_ONLY, 'whitespace-nowrap')}>{moment(createdAt)}</DataCell>
          <DataCell className="md:min-w-48">
            <p>{label}</p>
            <UnderName>{moment(createdAt)}</UnderName>
            {createdByName && (
              <p className="text-muted-foreground">{t('recordedBy', { name: createdByName })}</p>
            )}
          </DataCell>
          <DataCell isNumber className={WIDE_ONLY}>
            {kind === 'INCOME' && money(amount)}
          </DataCell>
          <DataCell isNumber className={WIDE_ONLY}>
            {kind === 'EXPENSE' && money(amount)}
          </DataCell>
          <DataCell isNumber className={PHONE_ONLY}>
            <p>{money(amount)}</p>
            <p className="text-muted-foreground">{t(`kinds.${kind}`)}</p>
          </DataCell>
        </DataRow>
      ))}
    </DataTable>
  );
}
