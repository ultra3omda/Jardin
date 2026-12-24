'use client';

import { PAYMENT_METHODS } from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';

import { AmountField, LongTextField, SelectField, TextField } from '@/components/crud/form-fields';
import { useSendOnce } from '@/components/crud/use-send-once';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { ModalActions } from '@/components/ui/modal';
import { recordPayment, type Invoice } from '@/lib/api/billing';
import { useMoneyWrite } from '@/lib/api/money-write';
import { useSchoolClock } from '@/lib/api/school-clock';
import {
  LONGEST_NOTES,
  LONGEST_REFERENCE,
  paymentSchema,
  type PaymentValues,
} from '@/lib/billing/payment-schema';
import { useFormats } from '@/lib/i18n/use-formats';
import { useOutOfTill } from '@/lib/till/use-out-of-till';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

import { PaymentNotRecorded } from './payment-not-recorded';

interface Props {
  /** As it is now: what is left to pay is the most that can be recorded. */
  invoice: Invoice;
  onRecorded: (invoice: Invoice) => void;
  onCancel: () => void;
}

export function PaymentForm({ invoice, onRecorded, onCancel }: Props) {
  const t = useTranslations('invoices');
  const tCommon = useTranslations('common');
  const { money } = useFormats();
  const { id, amount, paidAmount, balance, currency } = invoice;

  const today = useSchoolClock().today();
  const record = useMoneyWrite(recordPayment);
  const form = usePaymentForm(invoice, today, record.isPending);
  const [method, paidOn] = form.watch(['method', 'paidOn']);
  const { isClosed, openedOn } = useOutOfTill({ method, day: paidOn });
  const send = useSendOnce(async ({ reference, notes, ...payment }: PaymentValues) =>
    onRecorded(
      await record.mutateAsync({
        invoiceId: id,
        ...payment,
        reference: payment.method === 'cash' ? undefined : reference || undefined,
        notes: notes || undefined,
      }),
    ),
  );

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(send)} noValidate className="space-y-4">
        <dl className="grid grid-cols-3 gap-3 rounded-lg bg-paper-50 p-3 text-sm">
          <Sum label={t('invoice')} value={money(amount, currency)} />
          <Sum label={t('paid')} value={money(paidAmount, currency)} />
          <Sum label={t('left')} value={money(balance, currency)} />
        </dl>
        <AmountField name="amount" label={t('amount')} required />
        <SelectField name="method" label={t('method')} hint={isClosed && t('noTill')}>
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
        <TextField
          name="paidOn"
          type="date"
          label={t('paidOn')}
          hint={openedOn && t('openedLater', { day: openedOn })}
          max={today}
          required
        />
        <LongTextField
          name="notes"
          label={t('notes')}
          hint={t('notesForDirection')}
          maxLength={LONGEST_NOTES}
        />
        <PaymentNotRecorded error={record.error} currency={currency} />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onCancel}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={record.isPending}>
            {record.isPending ? tCommon('pleaseWait') : t('receiveIt')}
          </Button>
        </ModalActions>
      </form>
    </Form>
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

/** Opens on the whole balance, paid today in cash: what a school records most often. */
function usePaymentForm({ balance, currency }: Invoice, today: string, isRecording: boolean) {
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
  const isFollowing = !formState.dirtyFields.amount && !isRecording;
  useEffect(() => {
    if (isFollowing) resetField('amount', { defaultValue: balance });
  }, [isFollowing, balance, resetField]);
  return form;
}
