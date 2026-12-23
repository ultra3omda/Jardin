import { inDinars } from './cells';
import type { PaymentFile, PaymentRow } from './payment-rows';
import { type Remark, remarksOn } from './remarks';

const MS_IN_A_DAY = 86_400_000;
/** Between the day a cheque is received and the one written on it: a month is common. */
const USUAL_DAYS = 31;

/** What a spreadsheet of payments says against itself, whoever the payments belong to. */
export function checkPaymentFile(file: PaymentFile): Remark[] {
  return [
    ...remarksOn(
      'unreadable-payments',
      file.unreadable.map(({ ref, reason }) => `${ref} (${reason})`),
    ),
    ...remarksOn('unverified-export', wrongTotal(file)),
    ...remarksOn('cheque-dates', exchangedDates(file.rows)),
  ];
}

export function sumOf(rows: readonly Pick<PaymentRow, 'millimes'>[]): number {
  return rows.reduce((sum, { millimes }) => sum + millimes, 0);
}

/** A file ends with its total, or has one for each of its parts. */
function wrongTotal({ rows, unreadable, totals }: PaymentFile): string[] {
  const announced = totals.flatMap(({ ref, total }) => (total === null ? [] : [{ ref, total }]));
  const [highest] = [...announced].sort((a, b) => b.total - a.total);
  if (!highest || unreadable.length > 0) return [];

  const read = sumOf(rows);
  const parts = announced.reduce((sum, { total }) => sum + total, 0);
  if (highest.total === read || parts === read) return [];
  return [
    `${highest.ref} (total annoncé ${inDinars(highest.total)} TND, lignes lues ${inDinars(read)} TND)`,
  ];
}

/**
 * A family gives cheques to be cashed later; none is given long after its own date.
 * More of the second kind than of the first: the two columns are not the ones we think.
 */
function exchangedDates(rows: readonly PaymentRow[]): string[] {
  const cheques = rows.filter(({ method }) => method === 'cheque');
  const late = cheques.filter(({ dueOn, paidOn }) => daysBetween(dueOn, paidOn) > USUAL_DAYS);
  const postDated = cheques.filter(({ dueOn, paidOn }) => daysBetween(paidOn, dueOn) > USUAL_DAYS);
  return late.length > postDated.length ? late.map(({ ref }) => ref) : [];
}

function daysBetween(from: string, to: string): number {
  return (Date.parse(to) - Date.parse(from)) / MS_IN_A_DAY;
}
