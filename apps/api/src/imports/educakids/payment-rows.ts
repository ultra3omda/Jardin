import { type Cell, readDay, readMillimes, textOf } from './cells';
import { foldWords } from './names';

/** The two spreadsheets of EducaKids; also what `Payment.method` holds. */
export type PaymentMethod = 'cash' | 'cheque';

export interface PaymentRow {
  /** `cash#12`: the line 12 of the spreadsheet. The only name a payment has in a report. */
  ref: string;
  method: PaymentMethod;
  /** Of the pupil, first name first. */
  name: string;
  level: string;
  className: string;
  fee: string;
  /** In English. */
  month: string;
  millimes: number;
  /** The day that identifies the payment: for a cheque, the one written on it. */
  day: string;
  /** When the school received the money. */
  paidOn: string;
  dueOn: string;
  chequeNumber: string | null;
  bank: string | null;
}

export interface UnreadableRow {
  ref: string;
  reason: string;
}

/** What EducaKids says that the rows of a file add up to. */
export interface TotalRow {
  ref: string;
  total: number | null;
}

export interface PaymentFile {
  method: PaymentMethod;
  rows: PaymentRow[];
  unreadable: UnreadableRow[];
  totals: TotalRow[];
}

type RawRow = Readonly<Record<string, Cell>>;

/** The first record is the second line: the names of the columns took the first one. */
const FIRST_LINE = 2;

export function readPaymentFiles(
  { cash, cheques }: { cash: readonly RawRow[]; cheques: readonly RawRow[] },
  today: string,
): PaymentFile[] {
  return [readPaymentRows('cash', cash, today), readPaymentRows('cheque', cheques, today)];
}

/**
 * Reads a spreadsheet of payments. The columns have no usable name: the pupil is in
 * the first one, whatever it is called, and the others are `col1`, `col2`…
 */
export function readPaymentRows(
  method: PaymentMethod,
  records: readonly RawRow[],
  today: string,
): PaymentFile {
  const lines = records.flatMap((record, index): (PaymentRow | UnreadableRow | TotalRow)[] => {
    const ref = `${method}#${index + FIRST_LINE}`;
    if (isBlank(record) || (index === 0 && isHeader(method, record))) return [];
    if (isTotal(method, record)) return [{ ref, total: readMillimes(record.col3) }];
    return [toPaymentRow(ref, method, record, today)];
  });
  return {
    method,
    rows: lines.filter((line): line is PaymentRow => 'method' in line),
    unreadable: lines.filter((line): line is UnreadableRow => 'reason' in line),
    totals: lines.filter((line): line is TotalRow => 'total' in line),
  };
}

function toPaymentRow(
  ref: string,
  method: PaymentMethod,
  record: RawRow,
  today: string,
): PaymentRow | UnreadableRow {
  const millimes = readMillimes(record.col3);
  const days = daysOf(method, record);
  if (millimes === null || !days) {
    return { ref, reason: reasonOf(millimes === null, !days) };
  }
  if (days.receivedOn && days.receivedOn > today) return { ref, reason: 'date à venir' };
  return {
    ref,
    method,
    name: textOf(nameCell(record)),
    level: textOf(record.col1),
    className: textOf(record.col2),
    fee: textOf(record.col4),
    month: textOf(record.col5),
    millimes,
    day: days.dueOn,
    paidOn: days.receivedOn ?? days.dueOn,
    dueOn: days.dueOn,
    chequeNumber: method === 'cheque' ? textOf(record.col7) || null : null,
    bank: method === 'cheque' ? textOf(record.col6) || null : null,
  };
}

/** A cheque has two days: the one written on it, and the one the school received it. */
function daysOf(
  method: PaymentMethod,
  record: RawRow,
): { receivedOn: string | null; dueOn: string } | null {
  const receivedOn = readDay(method === 'cash' ? record.col7 : record.col10);
  const dueOn = method === 'cash' ? receivedOn : (readDay(record.col8) ?? receivedOn);
  return dueOn ? { receivedOn, dueOn } : null;
}

function reasonOf(isAmountUnread: boolean, isDayUnread: boolean): string {
  if (isAmountUnread && isDayUnread) return 'montant et date illisibles';
  return isAmountUnread ? 'montant illisible' : 'date illisible';
}

function nameCell(record: RawRow): Cell {
  return Object.values(record)[0];
}

function isBlank(record: RawRow): boolean {
  return Object.values(record).every((cell) => textOf(cell) === '');
}

/** The titles of the columns, in the first record: no figure where the payments have theirs. */
function isHeader(method: PaymentMethod, record: RawRow): boolean {
  const days = method === 'cash' ? [record.col7] : [record.col8, record.col10];
  return ![record.col3, ...days].some((cell) => /\d/.test(textOf(cell)));
}

function isTotal(method: PaymentMethod, record: RawRow): boolean {
  const [firstWord] = foldWords(Object.values(record).map(textOf).join(' '));
  return firstWord === 'total' && textOf(record.col2) === '' && daysOf(method, record) === null;
}
