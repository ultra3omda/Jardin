'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { ChoicesNotLoaded } from '@/components/crud/choices-not-loaded';
import { LongTextField, SelectField, TextField } from '@/components/crud/form-fields';
import { useSuppliers, type Expense } from '@/lib/api/cash-register';
import { LONGEST } from '@/lib/till/expense-schema';

interface Props {
  /** `YYYY-MM-DD`, at the school: an expense is paid already. */
  today: string;
  /** The expense that is changed: its supplier may have left the list since. */
  expense?: Expense;
  /** Said under the day of a new expense: why its cash comes out of no till. */
  dateHint?: string;
  /** What only a new expense asks: its amount, and how it was paid. */
  children?: ReactNode;
}

/** What a new expense and one that is changed have in common. */
export function ExpenseDetailFields({ today, expense, dateHint, children }: Props) {
  const t = useTranslations('expenses');
  const tInvoices = useTranslations('invoices');
  const tFields = useTranslations('fields');
  return (
    <>
      <TextField
        name="category"
        label={tFields('category')}
        placeholder={t('categoryExample')}
        maxLength={LONGEST.category}
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {children}
        <TextField
          name="paidAt"
          type="date"
          max={today}
          label={tFields('date')}
          hint={dateHint}
          required
        />
        <SupplierField expense={expense} />
      </div>
      <TextField name="reference" label={tInvoices('reference')} maxLength={LONGEST.reference} />
      <LongTextField name="notes" label={tInvoices('notes')} maxLength={LONGEST.notes} />
    </>
  );
}

function SupplierField({ expense }: Pick<Props, 'expense'>) {
  const t = useTranslations('expenses');
  const tSuppliers = useTranslations('suppliers');
  const { data: suppliers = [], isError, refetch } = useSuppliers();
  const { supplierId, supplierName, isSupplierDeleted } = expense ?? {};
  const isListed = suppliers.some(({ id }) => id === supplierId);

  return (
    <div className="space-y-2">
      <SelectField name="supplierId" label={t('supplier')}>
        <option value="">{t('noSupplier')}</option>
        {supplierId && supplierName && !isListed && (
          <option value={supplierId}>
            {isSupplierDeleted ? t('supplierGone', { name: supplierName }) : supplierName}
          </option>
        )}
        {suppliers.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
      {isError && <ChoicesNotLoaded message={tSuppliers('notLoaded')} onRetry={refetch} />}
    </div>
  );
}
