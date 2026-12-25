'use client';

import { useTranslations } from 'next-intl';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import type { CashMovement } from '@/lib/api/cash-register';
import { useFormats } from '@/lib/i18n/use-formats';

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
        { name: tFields('dateAndTime') },
        { name: t('label') },
        { name: t('totals.INCOME'), isNumber: true },
        { name: t('totals.EXPENSE'), isNumber: true },
      ]}
    >
      {movements.map(({ id, kind, amount, label, createdAt, createdByName }) => (
        <DataRow key={id}>
          <DataCell className="whitespace-nowrap">{moment(createdAt)}</DataCell>
          <DataCell className="min-w-48">
            <p>{label}</p>
            {createdByName && (
              <p className="text-muted-foreground">{t('recordedBy', { name: createdByName })}</p>
            )}
          </DataCell>
          <DataCell isNumber>{kind === 'INCOME' && money(amount)}</DataCell>
          <DataCell isNumber>{kind === 'EXPENSE' && money(amount)}</DataCell>
        </DataRow>
      ))}
    </DataTable>
  );
}
