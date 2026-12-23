import { amountRef, type AttachedPayment } from './attach-payments';
import { feeTitle } from './fee-title';
import { groupBy } from './group-by';
import {
  legacyPaymentMethod,
  paymentPrint,
  paymentRef,
  type PaymentRef,
  readPaymentRef,
} from './payment-key';
import type { PaymentFile, PaymentMethod, PaymentRow } from './payment-rows';
import { type Remark, remarksOn } from './remarks';
import type { KnownPayment } from './school-snapshot';

/** What the family handed over. */
export interface Settlement {
  method: PaymentMethod;
  paidOn: string;
  /** The number of the cheque. */
  reference: string | null;
  notes: string | null;
}

export interface NewPayment {
  invoiceId: string;
  externalRef: string;
  pupilId: string;
  title: string;
  millimes: number;
  dueOn: string;
  settlement: Settlement;
}

/** What an invoice of the first import lacks. A field that is left out is right as it is. */
export interface PaymentRepair {
  invoiceId: string;
  method: PaymentMethod;
  millimes: number;
  invoice: { externalRef: string; title: string; createdOn?: string; paidOn?: string };
  isLineMissing: boolean;
  settlement:
    | ({ kind: 'missing' } & Settlement)
    | { kind: 'incomplete'; id: string; paidOn: string; notes: string | null }
    | null;
}

export interface PaymentsPlan {
  create: NewPayment[];
  repair: PaymentRepair[];
  remarks: Remark[];
}

export interface PaymentsInput {
  attached: readonly AttachedPayment[];
  files: readonly PaymentFile[];
  known: readonly KnownPayment[];
  today: string;
  newId: () => string;
}

/** An imported invoice, and what tells which payment it is. The first import gave no rank. */
type Stored = { payment: KnownPayment } & Omit<PaymentRef, 'rank'> & { rank: number | null };

type Verdict = { payment: AttachedPayment } & (
  | { kind: 'known' }
  | { kind: 'new'; create: NewPayment; isAlike: boolean }
  | { kind: 'repaired'; repair: PaymentRepair }
);

/**
 * Compares two lots of payments by their content. A payment that Klasso has as many
 * times as the export is known, wherever its line has moved; one more is new; one
 * less has gone from EducaKids, and only the school can tell why.
 */
export function planPayments(input: PaymentsInput): PaymentsPlan {
  const { attached, files, known, today, newId } = input;
  const inKlasso = groupBy(known.map(identify), ({ print }) => print);
  const inExport = groupBy(attached, printOf);

  const verdicts = [...inExport].flatMap(([print, payments]) =>
    judge(print, payments, inOrder(inKlasso.get(print) ?? []), newId),
  );
  const missing = [...inKlasso].flatMap(([print, stored]) =>
    inOrder(stored).slice(inExport.get(print)?.length ?? 0),
  );
  const gone = missing.filter(({ payment }) => payment.status !== 'CANCELLED');
  const written = verdicts.filter(({ kind }) => kind !== 'known').map(({ payment }) => payment);

  const refsOf = (some: readonly AttachedPayment[]) => some.map(({ row }) => amountRef(row));
  return {
    create: verdicts.flatMap((verdict) => (verdict.kind === 'new' ? [verdict.create] : [])),
    repair: verdicts.flatMap((verdict) => (verdict.kind === 'repaired' ? [verdict.repair] : [])),
    remarks: [
      ...remarksOn('vanished-payments', gone.filter(isWithin(files)).map(invoiceRef)),
      ...remarksOn(
        'identical-payments',
        refsOf(verdicts.flatMap((v) => (v.kind === 'new' && v.isAlike ? [v.payment] : []))),
      ),
      ...remarksOn('other-class-payments', refsOf(written.filter((p) => p.isOtherClass))),
      ...remarksOn('post-dated-cheques', refsOf(written.filter(({ row }) => row.dueOn > today))),
      ...remarksOn(
        'earlier-payments',
        gone.filter((stored) => !isWithin(files)(stored)).map(invoiceRef),
      ),
    ],
  };
}

function printOf({ row, pupilId }: AttachedPayment): string {
  const { method, day, millimes } = row;
  return paymentPrint({ method, pupilId, label: `${row.fee} ${row.month}`, day, millimes });
}

function identify(payment: KnownPayment): Stored {
  const ref = readPaymentRef(payment.ref);
  if (ref) return { payment, ...ref };
  const method = legacyPaymentMethod(payment.ref) ?? 'cash';
  const { pupilId, title: label, millimes } = payment;
  const day = payment.paidOn ?? payment.dueOn;
  const print = paymentPrint({ method, pupilId: pupilId ?? '', label, day, millimes });
  return { payment, method, print, rank: null };
}

/** The cancelled ones last: a double the school cancelled is not the payment that was made. */
function inOrder(stored: readonly Stored[]): Stored[] {
  const weight = ({ payment, rank }: Stored) =>
    (payment.status === 'CANCELLED' ? 2 : 0) + (rank === null ? 1 : 0);
  return [...stored].sort((a, b) => weight(a) - weight(b));
}

/** The payments of one print, against the invoices of the same print. */
function judge(
  print: string,
  payments: readonly AttachedPayment[],
  stored: readonly Stored[],
  newId: () => string,
): Verdict[] {
  const taken = stored.flatMap(({ rank }) => rank ?? []);
  const free = Array.from({ length: payments.length + taken.length }, (_, index) => index + 1)
    .filter((rank) => !taken.includes(rank))
    .values();
  const nextRef = (method: PaymentMethod) =>
    paymentRef({ method, print, rank: free.next().value ?? 0 });

  return payments.map((payment, index): Verdict => {
    const invoice = stored[index];
    const { row } = payment;
    if (!invoice) {
      const create = newPayment(payment, nextRef(row.method), newId());
      return { kind: 'new', payment, create, isAlike: payments.length > 1 };
    }
    if (invoice.rank !== null) return { kind: 'known', payment };
    return {
      kind: 'repaired',
      payment,
      repair: repairOf(row, invoice.payment, nextRef(row.method)),
    };
  });
}

function newPayment(
  { row, pupilId }: AttachedPayment,
  externalRef: string,
  invoiceId: string,
): NewPayment {
  return {
    invoiceId,
    externalRef,
    pupilId,
    title: feeTitle(row.fee, row.month),
    millimes: row.millimes,
    dueOn: row.dueOn,
    settlement: settlementOf(row),
  };
}

function settlementOf({ method, paidOn, dueOn, chequeNumber, bank }: PaymentRow): Settlement {
  const [year, month, day] = dueOn.split('-');
  const due = `échéance le ${day}/${month}/${year}`;
  const notes = method === 'cheque' ? [bank, due].filter(Boolean).join(', ') : null;
  return { method, paidOn, reference: chequeNumber, notes };
}

function repairOf(row: PaymentRow, stored: KnownPayment, externalRef: string): PaymentRepair {
  const { status, settlements, issuedOn, millimes, invoiceId } = stored;
  // The first import took the date written on a cheque for the day it was received.
  const isMisdated =
    status === 'PAID' &&
    row.paidOn !== row.day &&
    [stored, ...settlements].every(({ paidOn }) => paidOn === row.day);
  const paidOn = isMisdated ? row.paidOn : stored.paidOn;
  return {
    invoiceId,
    method: row.method,
    millimes,
    invoice: {
      externalRef,
      title: feeTitle(row.fee, row.month),
      ...(paidOn !== null && issuedOn > paidOn && { createdOn: paidOn }),
      ...(isMisdated && { paidOn: row.paidOn }),
    },
    isLineMissing: !stored.hasLine,
    settlement: settlementRepair(stored, row, isMisdated),
  };
}

function settlementRepair(
  { status, settlements: [settlement] }: KnownPayment,
  row: PaymentRow,
  isMisdated: boolean,
): PaymentRepair['settlement'] {
  if (!settlement) return status === 'PAID' ? { kind: 'missing', ...settlementOf(row) } : null;
  const { id, paidOn, notes } = settlement;
  const right = {
    paidOn: isMisdated ? row.paidOn : paidOn,
    notes: notes ?? settlementOf(row).notes,
  };
  const isRight = right.paidOn === paidOn && right.notes === notes;
  return isRight ? null : { kind: 'incomplete', id, ...right };
}

/** Whether a payment falls between the first and the last day of its file. */
function isWithin(files: readonly PaymentFile[]): (stored: Stored) => boolean {
  const periods = new Map(
    files.map(({ method, rows }) => [method, rows.map(({ day }) => day).sort()]),
  );
  return ({ method, payment }) => {
    const days = periods.get(method) ?? [];
    const day = (method === 'cash' ? payment.paidOn : null) ?? payment.dueOn;
    const [first, last] = [days[0], days.at(-1)];
    return first !== undefined && last !== undefined && first <= day && day <= last;
  };
}

function invoiceRef({ payment: { invoiceId, millimes } }: Stored): string {
  return amountRef({ ref: `facture ${invoiceId}`, millimes });
}
