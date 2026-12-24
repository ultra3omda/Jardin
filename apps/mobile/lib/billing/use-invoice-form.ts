import { isoDateIn } from '@ecole-saas/shared';
import { useState } from 'react';

import { createInvoice, type Invoice, type NewInvoice } from '@/lib/api/billing';
import { useMoneyWrite } from '@/lib/api/money-write';
import { dayAfter, useSchoolTimeZone } from '@/lib/api/school-day';
import { useSendOnce } from '@/lib/api/use-send-once';
import i18n from '@/lib/i18n';
import { typedAmount } from '@/lib/school/money';
import { dayProblem } from './day-problem';
import { MOST_OF_A_THING, readAmount, readCount, timesOf } from './millimes';

export interface InvoiceTexts {
  studentId: string;
  title: string;
  /** What its only line is about. */
  label: string;
  quantity: string;
  unitPrice: string;
  dueDate: string;
}

type InvoiceErrors = Partial<Record<keyof InvoiceTexts, string>>;

/** The time a family usually has to pay. */
const USUAL_DELAY_DAYS = 30;

const EMPTY = { studentId: '', title: '', label: '', quantity: '1', unitPrice: '' };

function findErrors({ title, label, quantity, unitPrice, dueDate }: InvoiceTexts): InvoiceErrors {
  return {
    title: title.trim() ? undefined : i18n.t('fields.needed.title'),
    label: label.trim() ? undefined : i18n.t('finance.lineNeeded'),
    quantity: readCount(quantity)
      ? undefined
      : i18n.t('finance.writeQuantity', { max: MOST_OF_A_THING }),
    unitPrice: readAmount(unitPrice)
      ? undefined
      : i18n.t('finance.writeAmount', { example: typedAmount(120.5) }),
    dueDate: dayProblem(dueDate),
  };
}

/** What is typed about a new invoice of one line, and what creating it does. */
export function useInvoiceForm(onCreated: (invoice: Invoice) => void) {
  const zone = useSchoolTimeZone();
  const [typed, setTyped] = useState<Partial<InvoiceTexts>>({});
  const [errors, setErrors] = useState<InvoiceErrors>({});
  const creating = useMoneyWrite(createInvoice);
  const send = useSendOnce(async (invoice: NewInvoice) => {
    const created = await creating.mutateAsync(invoice);
    setTyped({});
    onCreated(created);
  });

  // The page stays open for days: until somebody types a day, it is counted from today.
  const usualDay = dayAfter(isoDateIn(zone), USUAL_DELAY_DAYS);
  const texts: InvoiceTexts = { ...EMPTY, dueDate: usualDay, ...typed };
  const quantity = readCount(texts.quantity);
  const unitPrice = readAmount(texts.unitPrice);

  function submit() {
    const found = findErrors(texts);
    setErrors(found);
    if (!quantity || !unitPrice || Object.values(found).some(Boolean)) return;
    send({
      studentId: texts.studentId || undefined,
      title: texts.title.trim(),
      dueDate: texts.dueDate,
      items: [{ label: texts.label.trim(), quantity, unitPrice }],
    });
  }

  return {
    texts,
    errors,
    /** What the family will be asked for; null until it can be told. */
    total: quantity && unitPrice ? timesOf(quantity, unitPrice) : null,
    change: (field: keyof InvoiceTexts) => (text: string) =>
      setTyped((known) => ({ ...known, [field]: text })),
    submit,
    error: creating.error,
    isSending: creating.isPending,
  };
}
