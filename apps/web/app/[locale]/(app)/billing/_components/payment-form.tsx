'use client';

import { PAYMENT_METHODS } from '@ecole-saas/shared';
import { useLocale, useTranslations } from 'next-intl';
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
  type ReadPayment,
  type TypedPayment,
} from '@/lib/billing/payment-schema';
import { useFormats } from '@/lib/i18n/use-formats';
import { typedAmount } from '@/lib/validation/typed-amount';
import { useReadingResolver } from '@/lib/validation/use-reading-resolver';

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
  const method = form.watch('method');
  const send = useSendOnce(async ({ reference, notes, ...payment }: ReadPayment) =>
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
  const locale = useLocale();
  const { money } = useFormats();
  const schema = useMemo(
    () => paymentSchema({ atMost: { amount: balance, text: money(balance, currency) }, today }),
    [balance, currency, money, today],
  );
  const left = typedAmount(balance, locale);
  const form = useForm<TypedPayment, unknown, ReadPayment>({
    resolver: useReadingResolver(schema),
    defaultValues: { amount: left, method: 'cash', reference: '', paidOn: today, notes: '' },
  });

  // The list may be older than the last payment: an amount that nobody typed follows the balance.
  const { formState, resetField } = form;
  const isFollowing = !formState.dirtyFields.amount && !isRecording;
  useEffect(() => {
    if (isFollowing) resetField('amount', { defaultValue: left });
  }, [isFollowing, left, resetField]);
  return form;
}
