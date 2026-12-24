'use client';

import { PAYMENT_METHODS } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, type FormEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';

import { AmountField, LongTextField, SelectField, TextField } from '@/components/crud/form-fields';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import type { Invoice } from '@/lib/api/billing';
import { useSchoolClock } from '@/lib/api/school-clock';
import {
  LONGEST_NOTES,
  LONGEST_REFERENCE,
  paymentSchema,
  type PaymentValues,
} from '@/lib/billing/payment-schema';
import type { ReceivingPayment } from '@/lib/billing/use-receive-payment';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { PaymentNotRecorded } from './payment-not-recorded';

interface Props {
  /** As it is now: what is left to pay is the most that can be recorded. */
  invoice: Invoice;
  receiving: ReceivingPayment;
  onCancel: () => void;
}

export function PaymentForm({ invoice, receiving, onCancel }: Props) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { isSending, isInDoubt, error, record, recordAgain } = receiving;
  // What is on the screen is what was sent, until somebody knows what became of it.
  const isLocked = isSending || isInDoubt;
  const today = useSchoolClock().today();
  const form = usePaymentForm(invoice, today, isLocked);
  const send = form.handleSubmit(({ reference, notes, ...payment }) =>
    record({
      ...payment,
      reference: payment.method === 'cash' ? undefined : reference || undefined,
      notes: notes || undefined,
    }),
  );
  const submit = (event: FormEvent) => {
    if (!isInDoubt) return void send(event);
    event.preventDefault();
    recordAgain();
  };

  return (
    <Form {...form}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Account invoice={invoice} />
        <fieldset disabled={isLocked} className="min-w-0 space-y-4">
          <PaymentFields today={today} currency={invoice.currency} />
        </fieldset>
        <PaymentNotRecorded error={error} currency={invoice.currency} />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={isSending}>
            {isSending ? tCommon('pleaseWait') : t('receiveIt')}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}

/** Where the invoice stands. */
function Account({ invoice: { amount, paidAmount, balance, currency } }: { invoice: Invoice }) {
  const t = useTranslations('invoices');
  const { money } = useFormats();
  return (
    <dl className="grid grid-cols-3 gap-3 rounded-lg bg-paper-50 p-3 text-sm">
      <Sum label={t('invoice')} value={money(amount, currency)} />
      <Sum label={t('paid')} value={money(paidAmount, currency)} />
      <Sum label={t('left')} value={money(balance, currency)} />
    </dl>
  );
}

function Sum({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums text-navy-900">{value}</dd>
    </div>
  );
}

function PaymentFields({ today, currency }: { today: string; currency: string }) {
  const t = useTranslations('invoices');
  const method = useWatch<PaymentValues, 'method'>({ name: 'method' });
  return (
    <>
      <AmountField name="amount" label={t('amount')} currency={currency} required />
      <SelectField name="method" label={t('method')}>
        {PAYMENT_METHODS.map((way) => (
          <option key={way} value={way}>
            {t(`methods.${way}`)}
          </option>
        ))}
      </SelectField>
      {method !== 'cash' && (
        <TextField
          name="reference"
          label={method === 'cheque' ? t('chequeNumber') : t('reference')}
          required={method === 'cheque'}
          maxLength={LONGEST_REFERENCE}
        />
      )}
      <TextField name="paidOn" type="date" label={t('paidOn')} max={today} required />
      <LongTextField
        name="notes"
        label={t('notes')}
        hint={t('notesForDirection')}
        maxLength={LONGEST_NOTES}
      />
    </>
  );
}

/** Opens on the whole balance, paid today in cash: what a school records most often. */
function usePaymentForm({ balance, currency }: Invoice, today: string, isLocked: boolean) {
  const { money } = useFormats();
  const schema = useMemo(
    () => paymentSchema({ atMost: { amount: balance, text: money(balance, currency) }, today }),
    [balance, currency, money, today],
  );
  const form = useForm<PaymentValues>({
    resolver: useSchemaResolver(schema),
    defaultValues: { amount: balance, method: 'cash', reference: '', paidOn: today, notes: '' },
  });

  // The list may be older than the last payment: an amount that nobody typed follows the balance.
  const { formState, resetField } = form;
  const isFollowing = !formState.dirtyFields.amount && !isLocked;
  useEffect(() => {
    if (isFollowing) resetField('amount', { defaultValue: balance });
  }, [isFollowing, balance, resetField]);
  return form;
}
