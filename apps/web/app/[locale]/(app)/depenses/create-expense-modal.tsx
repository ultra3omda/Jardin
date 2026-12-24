'use client';

import { PAYMENT_METHODS } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';

import { AmountField, SelectField } from '@/components/crud/form-fields';
import { useSendOnce } from '@/components/crud/use-send-once';
import { WriteFailed } from '@/components/crud/write-failed';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Modal, ModalActions } from '@/components/ui/modal';
import { createExpense } from '@/lib/api/cash-register';
import { useMoneyWrite } from '@/lib/api/money-write';
import { useSchoolClock } from '@/lib/api/school-clock';
import { usePaymentWords } from '@/lib/billing/use-payment-words';
import { expenseSchema } from '@/lib/till/expense-schema';
import { useOutOfTill } from '@/lib/till/use-out-of-till';
import { useToast } from '@/lib/ui/use-toast';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { ExpenseDetailFields } from './expense-detail-fields';

type Values = z.infer<ReturnType<typeof expenseSchema>>;

/** Records what the school has just paid. Cash comes out of the open till. */
export function CreateExpenseModal({ onClose }: { onClose: () => void }) {
  const t = useTranslations('expenses');
  const tInvoices = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { methodOf } = usePaymentWords();
  const toast = useToast();
  const { today: now } = useSchoolClock();
  const today = now();
  const schema = useMemo(() => expenseSchema(today), [today]);
  const form = useForm<Values>({
    resolver: useSchemaResolver(schema),
    defaultValues: {
      category: '',
      paidAt: today,
      method: 'cash',
      supplierId: '',
      reference: '',
      notes: '',
    },
  });
  const [method, day] = useWatch({ control: form.control, name: ['method', 'paidAt'] });
  const { isClosed, openedOn } = useOutOfTill({ method, day });
  const create = useMoneyWrite(createExpense);
  const send = useSendOnce(async (values: Values) => {
    const { method: paidWith, isInTill } = await create.mutateAsync(values);
    const isOutOfTill = paidWith === 'cash' && !isInTill;
    toast.success(isOutOfTill ? `${t('recorded')} ${t('outOfTill')}` : t('recorded'));
    onClose();
  });

  return (
    <Modal
      open
      size="lg"
      title={t('new')}
      onClose={onClose}
      dismissible={false}
      isBusy={create.isPending}
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
          <ExpenseDetailFields
            today={today}
            dateHint={openedOn && t('openedLater', { day: openedOn })}
          >
            <AmountField name="amount" label={tInvoices('amount')} required />
            <SelectField
              name="method"
              label={tInvoices('method')}
              hint={method === 'cash' && !openedOn && t(isClosed ? 'noTill' : 'cashText')}
            >
              {PAYMENT_METHODS.map((one) => (
                <option key={one} value={one}>
                  {methodOf(one)}
                </option>
              ))}
            </SelectField>
          </ExpenseDetailFields>
          <WriteFailed what={t('notRecorded')} maybe={t('maybeRecorded')} error={create.error} />
          <ModalActions>
            <Button type="button" variant="outline" onClick={onClose} disabled={create.isPending}>
              {tCommon('cancel')}
            </Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? tCommon('pleaseWait') : t('record')}
            </Button>
          </ModalActions>
        </form>
      </Form>
    </Modal>
  );
}
