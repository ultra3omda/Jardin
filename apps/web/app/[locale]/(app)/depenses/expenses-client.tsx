'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ListPagination } from '@/components/crud/list-pagination';
import { PeriodFilter } from '@/components/crud/period-filter';
import { QuestionModal } from '@/components/crud/question-modal';
import { ResourceListPage } from '@/components/crud/resource-list-page';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import {
  deleteExpense,
  EXPENSES_KEY,
  listExpenses,
  useSuppliers,
  type Expense,
  type ExpenseFilters,
} from '@/lib/api/cash-register';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { usePagedList } from '@/lib/hooks/use-paged-list';
import { useFormats } from '@/lib/i18n/use-formats';

import { CreateExpenseModal } from './create-expense-modal';
import { EditExpenseModal } from './edit-expense-modal';
import { ExpenseTable } from './expense-table';

/** What the school spent, the latest first, with what it adds up to. */
export function ExpensesClient() {
  const t = useTranslations('expenses');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  // Whoever keeps the till writes in it. What left it is taken back by the direction.
  const mayDelete = useAuthStore((s) => s.user?.role === 'SCHOOL_ADMIN');
  const [filters, setFilters] = useState<ExpenseFilters>({});
  const [isCreating, setIsCreating] = useState(false);
  const [toEdit, setToEdit] = useState<Expense | null>(null);
  const [toDelete, setToDelete] = useState<Expense | null>(null);
  const list = usePagedList([...EXPENSES_KEY, filters], (token, page) =>
    listExpenses(token, { ...filters, ...page }),
  );
  const isNarrowed = Object.values(filters).some(Boolean);
  const narrow = (change: ExpenseFilters) => {
    setFilters(change);
    list.onPage(1);
  };

  return (
    <>
      <ResourceListPage
        title={t('title')}
        description={t('text')}
        action={
          <Button type="button" onClick={() => setIsCreating(true)}>
            {t('new')}
          </Button>
        }
        isLoading={list.isLoading}
        isError={list.isError}
        errorMessage={t('notLoaded')}
        onRetry={list.refetch}
        isEmpty={list.total === 0 && !isNarrowed}
        emptyTitle={t('none')}
        emptyDescription={t('noneText')}
        skeletonCols={6}
      >
        <ExpenseFilterBar
          filters={filters}
          onChange={(change) => narrow({ ...filters, ...change })}
          onClear={isNarrowed ? () => narrow({}) : undefined}
        />
        {list.total === 0 ? (
          <p role="status" className="text-sm text-muted-foreground">
            {tCommon('nothingMatches')}
          </p>
        ) : (
          <div aria-busy={list.isStale} className="space-y-4">
            <p className="flex items-baseline gap-2 text-sm">
              {t('total')}
              <span className="text-lg font-semibold tabular-nums text-foreground">
                {money(list.answer?.totalAmount ?? 0)}
              </span>
            </p>
            <ExpenseTable
              expenses={list.items}
              onEdit={setToEdit}
              onDelete={mayDelete ? setToDelete : undefined}
            />
            <ListPagination
              page={list.page}
              pageSize={list.pageSize}
              total={list.total}
              counted={t('count', { count: list.total })}
              onPage={list.onPage}
            />
          </div>
        )}
      </ResourceListPage>

      {isCreating && <CreateExpenseModal onClose={() => setIsCreating(false)} />}
      {toEdit && (
        <EditExpenseModal expense={toEdit} mayDelete={mayDelete} onClose={() => setToEdit(null)} />
      )}
      {toDelete && <DeleteExpense expense={toDelete} onClose={() => setToDelete(null)} />}
    </>
  );
}

interface FilterBarProps {
  filters: ExpenseFilters;
  onChange: (change: ExpenseFilters) => void;
  /** Shows every expense again; left out when none is hidden. */
  onClear?: () => void;
}

function ExpenseFilterBar({ filters, onChange, onClear }: FilterBarProps) {
  const t = useTranslations('expenses');
  const tFields = useTranslations('fields');
  const { data: suppliers = [] } = useSuppliers();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Select
        aria-label={t('supplier')}
        value={filters.supplierId ?? ''}
        onChange={(event) => onChange({ supplierId: event.target.value })}
        // As wide as its longest choice, beside the period.
        className="w-auto"
        boxClassName="w-fit max-w-full"
      >
        <option value="">{t('allSuppliers')}</option>
        {suppliers.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </Select>
      <PeriodFilter
        label={tFields('date')}
        from={{ label: t('from'), value: filters.from, onChange: (from) => onChange({ from }) }}
        to={{ label: t('to'), value: filters.to, onChange: (to) => onChange({ to }) }}
      />
      {onClear && (
        <Button type="button" variant="ghost" onClick={onClear}>
          {t('clearFilters')}
        </Button>
      )}
    </div>
  );
}

/** Where the cash of an expense goes when it is taken back. */
function returnText({ isInTill, isTillClosed }: Expense) {
  if (!isInTill) return 'deleteText';
  return isTillClosed ? 'deleteClosedText' : 'deleteCashText';
}

function DeleteExpense({ expense, onClose }: { expense: Expense; onClose: () => void }) {
  const t = useTranslations('expenses');
  const { money } = useFormats();
  const { id, amount, category } = expense;
  return (
    <QuestionModal
      question={t('deleteQuestion', { amount: money(amount) })}
      consequence={t(returnText(expense), { category })}
      action={t('delete')}
      act={(token) => deleteExpense(token, id)}
      done={t('deleted')}
      notDone={t('notDeleted')}
      onClose={onClose}
    />
  );
}
