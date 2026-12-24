import { isoDateIn, type PaymentMethod } from '@ecole-saas/shared';
import { useState } from 'react';

import type { Invoice } from '@/lib/api/billing';
import { mayBeRecorded, useMoneyWrite } from '@/lib/api/money-write';
import { refusalText } from '@/lib/api/refusal-text';
import { useSchoolTimeZone } from '@/lib/api/school-day';
import { useSendOnce } from '@/lib/api/use-send-once';
import i18n from '@/lib/i18n';
import { formatAmount, typedAmount } from '@/lib/school/money';
import { amountProblem } from './amount-problem';
import { dayProblem } from './day-problem';
import { readAmount } from './millimes';
import { receivePayment, type Attempt, type Received } from './receive-payment';

export interface PaymentTexts {
  amount: string;
  /** The number of a cheque, or what a bank writes on a transfer. */
  reference: string;
  paidOn: string;
}

type PaymentErrors = Partial<Record<keyof PaymentTexts, string>>;

/** Said when more than the balance is typed, or when a colleague left less to pay meanwhile. */
export const atMostText = (balance: number, currency: string): string =>
  i18n.t('finance.atMost', { amount: formatAmount(balance, currency) });

/** What the API would answer, said before anything is sent. */
const refusal = (code: string): string => refusalText(400, code, {});

function aboveBalance(typed: string, { balance, currency }: Invoice): string | undefined {
  const amount = readAmount(typed);
  return amount !== null && amount > balance ? atMostText(balance, currency) : undefined;
}

function findErrors(
  { amount, reference, paidOn }: PaymentTexts,
  method: PaymentMethod,
  invoice: Invoice,
  today: string,
): PaymentErrors {
  return {
    amount: amountProblem(amount) ?? aboveBalance(amount, invoice),
    reference:
      method === 'cheque' && !reference.trim() ? refusal('CHEQUE_REFERENCE_REQUIRED') : undefined,
    paidOn: dayProblem(paidOn) ?? (paidOn > today ? refusal('PAYMENT_DATE_IN_FUTURE') : undefined),
  };
}

/** What is typed about a payment, and what recording it does. */
export function usePaymentForm(invoice: Invoice, method: PaymentMethod) {
  const today = isoDateIn(useSchoolTimeZone());
  const [typed, setTyped] = useState<Partial<PaymentTexts>>({});
  const [errors, setErrors] = useState<PaymentErrors>({});
  const [received, setReceived] = useState<Received | null>(null);
  const recording = useMoneyWrite(receivePayment);
  const send = useSendOnce(async (attempt: Attempt) =>
    setReceived(await recording.mutateAsync(attempt)),
  );

  // Until somebody types an amount, it follows what is left to pay.
  const texts: PaymentTexts = {
    amount: typedAmount(invoice.balance),
    reference: '',
    paidOn: today,
    ...typed,
  };
  const isInDoubt = recording.error !== null && mayBeRecorded(recording.error);

  function submit() {
    if (isInDoubt && recording.variables) {
      send({ ...recording.variables, isAgain: true });
      return;
    }
    const found = findErrors(texts, method, invoice, today);
    setErrors(found);
    const amount = readAmount(texts.amount);
    if (!amount || Object.values(found).some(Boolean)) return;
    // What the screen shows from now on is what was sent.
    setTyped(texts);
    send({
      invoiceId: invoice.id,
      payment: {
        amount,
        method,
        reference: (method !== 'cash' && texts.reference.trim()) || undefined,
        // Left out, it is today for the school, whatever the clock of the phone says.
        paidOn: texts.paidOn === today ? undefined : texts.paidOn,
      },
      known: invoice.payments.map(({ id }) => id),
      isAgain: false,
    });
  }

  return {
    texts,
    errors,
    change: (field: keyof PaymentTexts) => (text: string) =>
      setTyped((known) => ({ ...known, [field]: text })),
    submit,
    received,
    error: recording.error,
    isSending: recording.isPending,
    /** Nothing can change while a payment is on its way, or when nobody knows where it is. */
    isLocked: recording.isPending || isInDoubt,
  };
}

export type PaymentForm = ReturnType<typeof usePaymentForm>;
