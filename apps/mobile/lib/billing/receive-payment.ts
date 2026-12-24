import {
  readInvoice,
  recordPayment,
  type Invoice,
  type NewPayment,
  type Payment,
} from '@/lib/api/billing';
import { ApiError } from '@/lib/api/client';
import { UnknownOutcome } from '@/lib/api/money-write';

export interface Attempt {
  invoiceId: string;
  payment: NewPayment;
  /** The payments of the invoice before this one. */
  known: string[];
  /** Sent once more, because nobody knows what became of it. */
  isAgain: boolean;
}

export interface Received {
  /** As it is after the payment. */
  invoice: Invoice;
  payment?: Payment;
}

/** The API has recorded the same payment a moment ago: this one is not missing. */
export const isDuplicate = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'DUPLICATE_PAYMENT';

/** The payment of this attempt, among those of the invoice. */
const foundIn = (invoice: Invoice, { known, payment }: Attempt): Payment | undefined =>
  invoice.payments.find(
    ({ id, amount, method }) =>
      !known.includes(id) && amount === payment.amount && method === payment.method,
  );

/** What became of a payment sent before; nothing when it never arrived. */
async function lookFor(attempt: Attempt): Promise<Received | undefined> {
  const invoice = await readInvoice(attempt.invoiceId).catch(() => {
    throw new UnknownOutcome();
  });
  const payment = foundIn(invoice, attempt);
  return payment && { invoice, payment };
}

async function send(attempt: Attempt): Promise<Received> {
  const { recordedPaymentId, ...invoice } = await recordPayment(attempt.invoiceId, attempt.payment);
  const recorded = invoice.payments.find(({ id }) => id === recordedPaymentId);
  return { invoice, payment: recorded ?? foundIn(invoice, attempt) };
}

/**
 * Records a payment. When its answer was lost, it is looked for before it is sent again: the
 * same money is never counted twice.
 */
export async function receivePayment(attempt: Attempt): Promise<Received> {
  const arrived = attempt.isAgain && (await lookFor(attempt));
  if (arrived) return arrived;
  try {
    return await send(attempt);
  } catch (error) {
    // The first one may still have been on its way when it was looked for.
    const late = attempt.isAgain && isDuplicate(error) && (await lookFor(attempt));
    if (late) return late;
    throw error;
  }
}
