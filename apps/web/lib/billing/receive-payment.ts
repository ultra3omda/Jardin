import { ApiError } from '@/lib/api/api-error';
import {
  readInvoice,
  recordPayment,
  type Invoice,
  type InvoicePayment,
  type NewPayment,
} from '@/lib/api/billing';
import { mayBeRecorded, UnknownOutcome } from '@/lib/api/money-write';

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
  payment?: InvoicePayment;
  /** It was sent more than once, by somebody or by the browser itself. */
  isCountedOnce?: boolean;
}

/** The API has recorded the same payment a moment ago: this one is not missing. */
export const isDuplicate = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'DUPLICATE_PAYMENT';

/** The payment that the API already has, as its refusal of the second one says. */
function namedBy(error: unknown): string | undefined {
  const refusal = error instanceof ApiError ? error.body : undefined;
  return (refusal as { payment?: { id?: string } } | undefined)?.payment?.id;
}

/** After such an error, the invoice may have the payment. */
export const mayHaveArrived = (error: unknown): boolean =>
  mayBeRecorded(error) || isDuplicate(error);

/**
 * The payment of an attempt, when the invoice has it: the one that the refusal names, or one like
 * it. Never one that was there before: the second of two equal payments is not received yet.
 */
export function arrivedIn(
  invoice: Invoice,
  { payment: { amount, method }, known, isAgain }: Attempt,
  error?: unknown,
): Received | undefined {
  const named = namedBy(error);
  const payment = invoice.payments.find(
    (each) =>
      !known.includes(each.id) &&
      (named ? each.id === named : each.amount === amount && each.method === method),
  );
  return payment && { invoice, payment, isCountedOnce: isAgain || isDuplicate(error) };
}

const lookFor = async (
  token: string,
  attempt: Attempt,
  error?: unknown,
): Promise<Received | undefined> =>
  arrivedIn(await readInvoice(token, attempt.invoiceId), attempt, error);

async function send(token: string, attempt: Attempt): Promise<Received> {
  const { invoiceId, payment } = attempt;
  const { recordedPaymentId, ...invoice } = await recordPayment(token, { invoiceId, ...payment });
  const recorded = invoice.payments.find(({ id }) => id === recordedPaymentId);
  return { invoice, payment: recorded ?? arrivedIn(invoice, attempt)?.payment };
}

/**
 * Records a payment. When its answer is lost, it is looked for, and again before it is sent once
 * more: the same money is never counted twice.
 */
export async function receivePayment(token: string, attempt: Attempt): Promise<Received> {
  if (attempt.isAgain) {
    const arrived = await lookFor(token, attempt).catch(() => {
      throw new UnknownOutcome();
    });
    if (arrived) return arrived;
  }
  try {
    return await send(token, attempt);
  } catch (error) {
    // The first one was still on its way when it was looked for, or the browser, which had lost
    // the answer, sent it again by itself.
    const arrived =
      mayHaveArrived(error) && (await lookFor(token, attempt, error).catch(() => undefined));
    if (arrived) return arrived;
    throw error;
  }
}
