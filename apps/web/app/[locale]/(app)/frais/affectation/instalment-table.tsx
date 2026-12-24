'use client';

import { useTranslations } from 'next-intl';

import type { FeeInstalment } from '@/lib/api/fees';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { FeeCell, FeeTable } from '../_components/fee-table';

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
    { name: t('instalments.dueDate') },
    { name: t('amount'), isNumber: true },
    ...(instalments.some(isAssigned) ? [{ name: tField('status') }] : []),
  ];
  return (
    <FeeTable label={label} columns={columns}>
      {instalments.map((each) => (
        <tr key={`${each.label} ${each.dueDate}`}>
          <FeeCell>{each.label}</FeeCell>
          <FeeCell className="whitespace-nowrap tabular-nums">{day(each.dueDate)}</FeeCell>
          <FeeCell isNumber>{money(each.amount)}</FeeCell>
          {isAssigned(each) && <FeeCell>{t(`instalments.${stateOf(each)}`)}</FeeCell>}
        </tr>
      ))}
    </FeeTable>
  );
}
