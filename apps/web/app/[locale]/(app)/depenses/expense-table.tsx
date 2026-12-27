'use client';

import { useTranslations } from 'next-intl';

import { DataCell, DataRow, DataTable } from '@/components/crud/data-table';
import { Button } from '@/components/ui/button';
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
        { name: tFields('date') },
        { name: tFields('category') },
        { name: t('supplier') },
        { name: tInvoices('method') },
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
  const { day, money } = useFormats();
  const { category, amount, paidAt, notes, supplierName, isSupplierDeleted } = expense;
  const about = (label: string) => tCommon('labelled', { label, value: category });

  return (
    <DataRow>
      <DataCell className="whitespace-nowrap">{day(paidAt)}</DataCell>
      <DataCell>
        <p className="font-medium text-foreground">{category}</p>
        {notes && <WrittenText className="text-muted-foreground">{notes}</WrittenText>}
      </DataCell>
      <DataCell>
        {supplierName && isSupplierDeleted
          ? t('supplierGone', { name: supplierName })
          : supplierName}
      </DataCell>
      <DataCell>
        <PaidWith expense={expense} />
      </DataCell>
      <DataCell isNumber>{money(amount)}</DataCell>
      <DataCell>
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={about(tCommon('edit'))}
            onClick={() => onEdit(expense)}
          >
            {tCommon('edit')}
          </Button>
          {onDelete && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={about(tCommon('delete'))}
              onClick={() => onDelete(expense)}
            >
              {tCommon('delete')}
            </Button>
          )}
        </div>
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
