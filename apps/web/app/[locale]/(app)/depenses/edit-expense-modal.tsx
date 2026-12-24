'use client';

import { changedFields, onlyChanged } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';

import { NotSaved } from '@/components/crud/not-saved';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Modal, ModalActions } from '@/components/ui/modal';
import { changeExpense, type Expense } from '@/lib/api/cash-register';
import { useMoneyWrite } from '@/lib/api/money-write';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';
import { expenseDetailsSchema } from '@/lib/till/expense-schema';
import { useToast } from '@/lib/ui/use-toast';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { ExpenseDetailFields } from './expense-detail-fields';

type Details = z.infer<ReturnType<typeof expenseDetailsSchema>>;

interface Props {
  expense: Expense;
  /** Whether they can take it back themselves, to write it again. */
  mayDelete: boolean;
  onClose: () => void;
}

/** Everything but the amount and the method, with which the till was counted. */
export function EditExpenseModal({ expense, mayDelete, onClose }: Props) {
  const t = useTranslations('expenses');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const toast = useToast();
  const { today: now } = useSchoolClock();
  const today = now();
  const stored: Details = {
    category: expense.category,
    paidAt: expense.paidAt.slice(0, 'YYYY-MM-DD'.length),
    supplierId: expense.supplierId ?? '',
    reference: expense.reference ?? '',
    notes: expense.notes ?? '',
  };
  const schema = useMemo(() => expenseDetailsSchema(today), [today]);
  const form = useForm<Details>({
    resolver: useSchemaResolver(schema),
    defaultValues: stored,
  });
  const change = useMoneyWrite(changeExpense);
  const send = useSendOnce(async (values: Details) => {
    const changed = changedFields(stored, values);
    if (changed.length > 0) {
      await change.mutateAsync({ id: expense.id, ...onlyChanged(values, changed) });
      toast.success(t('recorded'));
    }
    onClose();
  });

  return (
    <Modal
      open
      size="lg"
      title={t('editTitle', { amount: money(expense.amount) })}
      description={t(mayDelete ? 'editText' : 'editTextStaff')}
      onClose={onClose}
      dismissible={false}
      isBusy={change.isPending}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
          <ExpenseDetailFields today={today} expense={expense} />
          <NotSaved what={t('notRecorded')} error={change.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={change.isPending}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={change.isPending}>
              {change.isPending ? tCommon('pleaseWait') : tCommon('save')}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </Modal>
  );
}
