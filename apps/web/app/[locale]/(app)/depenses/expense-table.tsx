'use client';

import { useTranslations } from 'next-intl';

import { WIDE_ONLY, UnderName } from '@/components/ui/data-table';
import { cn } from '@/lib/utils';
import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { EditMenu } from '@/components/ui/edit-menu';
import { WrittenText } from '@/components/ui/written-text';
import type { Expense } from '@/lib/api/cash-register';
import { usePaymentWords } from '@/lib/billing/use-payment-words';
import { useFormats } from '@/lib/i18n/use-formats';

interface Props {
  expenses: Expense[];
  onEdit: (expense: Expense) => void;
  /** Left out for whoever may not. */
  onDelete?: (expense: Expense) => void;
}

export function ExpenseTable({ expenses, onEdit, onDelete }: Props) {
  const t = useTranslations('expenses');
  const tCommon = useTranslations('common');
  const tFields = useTranslations('fields');
  const tInvoices = useTranslations('invoices');
  return (
    <DataTable
      label={t('title')}
      columns={[
        { name: tFields('date'), className: WIDE_ONLY },
        { name: tFields('category') },
        { name: t('supplier'), className: WIDE_ONLY },
        { name: tInvoices('method'), className: WIDE_ONLY },
        { name: tInvoices('amount'), isNumber: true },
        { name: tCommon('actions'), isActions: true },
      ]}
    >
      {expenses.map((expense) => (
        <ExpenseRow key={expense.id} expense={expense} onEdit={onEdit} onDelete={onDelete} />
      ))}
    </DataTable>
  );
}

function ExpenseRow({ expense, onEdit, onDelete }: Omit<Props, 'expenses'> & { expense: Expense }) {
  const t = useTranslations('expenses');
  const tCommon = useTranslations('common');
  const { day, list, money } = useFormats();
  const { methodOf } = usePaymentWords();
  const { category, amount, paidAt, notes, supplierName, isSupplierDeleted } = expense;

  return (
    <DataRow>
      <DataCell className={cn(WIDE_ONLY, 'whitespace-nowrap')}>{day(paidAt)}</DataCell>
      <DataCell>
        <p className="font-medium text-foreground">{category}</p>
        <UnderName>{list([day(paidAt), supplierName, methodOf(expense.method)])}</UnderName>
        {notes && <WrittenText className="text-muted-foreground">{notes}</WrittenText>}
      </DataCell>
      <DataCell className={WIDE_ONLY}>
        {supplierName && isSupplierDeleted
          ? t('supplierGone', { name: supplierName })
          : supplierName}
      </DataCell>
      <DataCell className={WIDE_ONLY}>
        <PaidWith expense={expense} />
      </DataCell>
      <DataCell isNumber>{money(amount)}</DataCell>
      <DataCell className="py-0.5 text-end">
        <EditMenu
          name={category}
          onEdit={() => onEdit(expense)}
          onDelete={onDelete && (() => onDelete(expense))}
        />
      </DataCell>
    </DataRow>
  );
}

/** How it was paid, and what helps to find it again: its reference, and who recorded it. */
function PaidWith({
  expense: { method, reference, recordedByName, isInTill },
}: {
  expense: Expense;
}) {
  const t = useTranslations('expenses');
  const { methodOf, referenceOf } = usePaymentWords();
  const details = [
    reference && referenceOf(method, reference),
    recordedByName && t('recordedBy', { name: recordedByName }),
    method === 'cash' && !isInTill && t('outOfTill'),
  ].filter((detail): detail is string => Boolean(detail));
  return (
    <>
      <p>{methodOf(method)}</p>
      {details.map((detail) => (
        <p key={detail} className="text-muted-foreground">
          {detail}
        </p>
      ))}
    </>
  );
}
