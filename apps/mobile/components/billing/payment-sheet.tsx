import { PAYMENT_METHODS, isPaymentMethod, type PaymentMethod } from '@ecole-saas/shared';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, FormField, FormSheet, Picker, Text, haptic } from '@klasso/ui-mobile';
import { AmountField } from '@/components/ui/amount-field';
import { Notice } from '@/components/ui/notice';
import { SheetButtons } from '@/components/ui/sheet-buttons';
import { useInvoice, type Invoice } from '@/lib/api/billing';
import { ApiError } from '@/lib/api/client';
import { invoiceName, methodName } from '@/lib/billing/invoice-words';
import { isDuplicate } from '@/lib/billing/receive-payment';
import { useOutOfTill } from '@/lib/billing/use-out-of-till';
import { atMostText, usePaymentForm, type PaymentForm } from '@/lib/billing/use-payment-form';
import { formatAmount } from '@/lib/school/money';
import { MoneyRefusal } from './money-refusal';
import { PaymentReceived } from './payment-received';

/** As long as the API accepts. */
const LONGEST_REFERENCE = 200;

interface PaymentSheetProps {
  invoice: Invoice;
  /** The means of payment, kept by the page from one payment to the next. */
  method: PaymentMethod;
  onMethodChange: (method: PaymentMethod) => void;
  onClose: () => void;
}

/**
 * Records what a family has just paid of an invoice, then says what is left to pay. Both share one
 * sheet: an iPhone does not open a second one while the first is closing. Once a payment is sent,
 * leaving loses nothing: the sheet no longer says that it would.
 */
export function PaymentSheet({
  invoice: listed,
  method,
  onMethodChange,
  onClose,
}: PaymentSheetProps) {
  const { t } = useTranslation();
  // Read again when it opens: a colleague may have recorded a payment since the list was.
  const { data: invoice = listed } = useInvoice(listed.id);
  const form = usePaymentForm(invoice, method);
  const isReceived = Boolean(form.received);
  // The hand is told too, once the payment is recorded (MASTER.md § 8).
  useEffect(() => {
    if (isReceived) haptic('success');
  }, [isReceived]);

  if (form.received) {
    return (
      <FormSheet
        visible
        title={t('finance.receivedTitle')}
        onClose={onClose}
        hasOwnQuestion
        footer={<Button label={t('common.close')} onPress={onClose} />}
      >
        <PaymentReceived {...form.received} />
      </FormSheet>
    );
  }
  return (
    <FormSheet
      visible
      title={t('finance.receive')}
      onClose={onClose}
      isBusy={form.isSending}
      hasOwnQuestion={form.isLocked}
      footer={
        <View style={{ gap: 12 }}>
          <NotReceived error={form.error} currency={invoice.currency} />
          <SheetButtons
            label={t('finance.receiveIt')}
            onSubmit={form.submit}
            isSubmitting={form.isSending}
            onClose={onClose}
          />
        </View>
      }
    >
      <WhatIsPaid invoice={invoice} />
      <PaymentFields
        form={form}
        currency={invoice.currency}
        method={method}
        onMethodChange={onMethodChange}
      />
    </FormSheet>
  );
}

/** The invoice being paid, and where its account stands: the wrong family is soon picked. */
function WhatIsPaid({ invoice }: { invoice: Invoice }) {
  const { t } = useTranslation();
  const { title, studentName, amount, paidAmount, balance, currency } = invoice;
  const sums: [label: string, sum: number][] = [
    [t('finance.amount'), amount],
    [t('payments.paid'), paidAmount],
    [t('payments.left'), balance],
  ];
  return (
    <View style={{ gap: 4, marginBottom: 16 }}>
      <Text variant="cardTitle">{invoiceName(invoice)}</Text>
      {studentName ? (
        <Text variant="hint" tone="muted">
          {title}
        </Text>
      ) : null}
      {sums.map(([label, sum]) => (
        <Text key={label} variant="hint">
          {t('common.labelled', { label, value: formatAmount(sum, currency) })}
        </Text>
      ))}
    </View>
  );
}

type PaymentFieldsProps = Pick<PaymentSheetProps, 'method' | 'onMethodChange'> & {
  form: PaymentForm;
  currency: string;
};

function PaymentFields({ form, currency, method, onMethodChange }: PaymentFieldsProps) {
  const { t } = useTranslation();
  const { texts, errors, change, isLocked } = form;
  const { isClosed, openedOn } = useOutOfTill({ method, day: texts.paidOn });
  return (
    <>
      <AmountField
        label={t('finance.amount')}
        required
        value={texts.amount}
        onChangeText={change('amount')}
        currency={currency}
        error={errors.amount}
        editable={!isLocked}
      />
      <Picker
        label={t('finance.method')}
        value={method}
        onChange={(value) => {
          if (isPaymentMethod(value)) onMethodChange(value);
        }}
        options={PAYMENT_METHODS.map((value) => ({ value, label: methodName(value) }))}
        hint={isClosed ? t('finance.noTill') : undefined}
        disabled={isLocked}
      />
      {method === 'cash' ? null : (
        <FormField
          label={t(method === 'cheque' ? 'finance.chequeNumber' : 'finance.reference')}
          required={method === 'cheque'}
          value={texts.reference}
          onChangeText={change('reference')}
          error={errors.reference}
          maxLength={LONGEST_REFERENCE}
          autoCapitalize="none"
          editable={!isLocked}
        />
      )}
      <FormField
        label={t('finance.paidOn')}
        required
        value={texts.paidOn}
        onChangeText={change('paidOn')}
        error={errors.paidOn}
        hint={openedOn && t('finance.openedLater', { day: openedOn })}
        placeholder={t('fields.dateFormat')}
        autoCapitalize="none"
        keyboardType="numbers-and-punctuation"
        editable={!isLocked}
      />
    </>
  );
}

/** What a colleague has just done about the same invoice: the same payment, or another one. */
function newsOf(error: Error | null, currency: string): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  if (isDuplicate(error)) return error.message;
  const balance = error.code === 'PAYMENT_EXCEEDS_BALANCE' ? error.details?.balance : undefined;
  return typeof balance === 'number' ? atMostText(balance, currency) : undefined;
}

function NotReceived({ error, currency }: { error: Error | null; currency: string }) {
  const { t } = useTranslation();
  const news = newsOf(error, currency);
  if (news) return <Notice tone="error" text={news} />;
  return (
    <MoneyRefusal
      what={t('finance.notReceived')}
      maybe={t('finance.maybeReceived')}
      error={error}
    />
  );
}
