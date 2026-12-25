'use client';

import { useTranslations } from 'next-intl';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import type { FeeInstalment } from '@/lib/api/fees';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

type Instalment = Pick<FeeInstalment, 'label' | 'dueDate' | 'amount'> & Partial<FeeInstalment>;

/** An instalment that is neither invoiced nor paid may still change, or go. */
export function stateOf({ amount, left, invoiceId }: FeeInstalment) {
  if (left < amount) return left > 0 ? 'partly' : 'paid';
  return invoiceId ? 'invoiced' : 'free';
}

/** What a pupil pays and when; and, once the fee is assigned, what became of each instalment. */
export function InstalmentTable({
  label,
  instalments,
}: {
  label: string;
  instalments: Instalment[];
}) {
  const t = useSchoolTexts('fees');
  const tField = useTranslations('fields');
  const { day, money } = useFormats();
  const isAssigned = (each: Instalment): each is FeeInstalment => each.id !== undefined;
  const columns = [
    { name: t('instalments.one') },
    { name: t('amount'), isNumber: true },
    ...(instalments.some(isAssigned) ? [{ name: tField('status') }] : []),
  ];
  return (
    <DataTable label={label} columns={columns}>
      {instalments.map((each) => (
        <DataRow key={`${each.label} ${each.dueDate}`}>
          <DataCell>
            <p>{each.label}</p>
            <p className="tabular-nums text-muted-foreground">{day(each.dueDate)}</p>
          </DataCell>
          <DataCell isNumber>{money(each.amount)}</DataCell>
          {isAssigned(each) && <DataCell>{t(`instalments.${stateOf(each)}`)}</DataCell>}
        </DataRow>
      ))}
    </DataTable>
  );
}
