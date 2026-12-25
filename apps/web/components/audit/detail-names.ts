import { partOf, textFor, type JournalTexts } from './journal-texts';

/** Says nothing to a school: where a file is kept, or whether an e-mail left. */
export const TECHNICAL_DETAILS = [
  'archiveBytes',
  'contents',
  'delivered',
  'emailDelivered',
  'error',
  'objectKey',
  'operator',
  'providerId',
];

/** Sums of money: the traces keep them as the text of the exact amount. */
export const AMOUNTS = [
  'baseSalary',
  'grossSalary',
  'totalDeductions',
  'netSalary',
  'netBefore',
  'netAfter',
  'amount',
  'openingFloat',
  'expectedAmount',
  'countedAmount',
  'variance',
  'defaultAmount',
  'amountPerStudent',
  'totalAmount',
  'advanceAmount',
  'due',
  'upcoming',
];

/** What a detail of a trace is called; one that has no text is shown under its own name. */
export const detailName = (detail: string, t: JournalTexts): string =>
  textFor('details', detail, t) ?? detail;

/**
 * The details in the order in which they are read, which is that of their texts: the database gives
 * them back in its own.
 */
export function inReadingOrder(details: string[], t: JournalTexts): string[] {
  const order = Object.keys(partOf('details', t));
  const rank = (detail: string) => (order.includes(detail) ? order.indexOf(detail) : order.length);
  return [...details].sort((one, other) => rank(one) - rank(other));
}

/** The word for a code: that of its own detail first, since `PAID` is not the same everywhere. */
export const wordFor = (detail: string, code: string, t: JournalTexts): string | null =>
  textFor('words', `${detail}_${code}`, t) ?? textFor('words', code, t);
