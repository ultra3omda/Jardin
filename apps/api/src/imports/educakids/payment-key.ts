import { createHash } from 'node:crypto';

import { foldWords } from './names';
import type { PaymentMethod } from './payment-rows';

/** What makes a payment itself, whatever its line in the spreadsheet. */
export interface PaymentContent {
  method: PaymentMethod;
  /** The id of the pupil's file in Klasso: EducaKids may give a child another number. */
  pupilId: string;
  /** The fee and the month as EducaKids writes them. */
  label: string;
  /** `YYYY-MM-DD`; for a cheque, the day written on it. */
  day: string;
  millimes: number;
}

/** `externalRef` of an imported invoice. */
export interface PaymentRef {
  method: PaymentMethod;
  print: string;
  /** Tells apart the payments of the same print: 1, 2… */
  rank: number;
}

const REF = /^ek-pay-v2-(cash|cheque)-([0-9a-f]{32})-(\d+)$/;
/** The first import numbered the payments by their line: one more at the top moved them all. */
const FIRST_IMPORT_REF = /^ek-pay-(cash|cheque)-\d+$/;
const PRINT_LENGTH = 32;
/** What the first import wrote in a title for a cell that was missing. */
const MISSING_CELL = new Set(['undefined', 'null']);

/** The start of `externalRef` on every imported invoice. */
export const PAYMENT_REF_PREFIX = 'ek-pay-';

/** Two payments have the same print when nothing in the export tells them apart. */
export function paymentPrint({ method, pupilId, label, day, millimes }: PaymentContent): string {
  const words = foldWords(label).filter((word) => !MISSING_CELL.has(word));
  return createHash('sha256')
    .update(JSON.stringify([method, pupilId, words, day, millimes]))
    .digest('hex')
    .slice(0, PRINT_LENGTH);
}

export function paymentRef({ method, print, rank }: PaymentRef): string {
  return `${PAYMENT_REF_PREFIX}v2-${method}-${print}-${rank}`;
}

export function readPaymentRef(ref: string): PaymentRef | null {
  const [, method, print, rank] = REF.exec(ref) ?? [];
  return print && rank ? { method: method as PaymentMethod, print, rank: Number(rank) } : null;
}

export function legacyPaymentMethod(ref: string): PaymentMethod | null {
  return (FIRST_IMPORT_REF.exec(ref)?.[1] as PaymentMethod | undefined) ?? null;
}
