/** What a French or Tunisian Excel splits columns on: with a comma, everything lands in column A. */
const SEPARATOR = ';';
/** First characters that make a spreadsheet run a cell instead of showing it. */
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[;"\r\n]/;

/** Comes first in the file of a CSV: without it, Excel misreads every accent. */
export const BYTE_ORDER_MARK = '\ufeff';

/**
 * One cell (RFC 4180): quoted when it contains the separator, a quote or a line break.
 * A text that a spreadsheet would run as a formula gets an apostrophe in front of it.
 */
function csvCell(value: unknown): string {
  const raw = value == null ? '' : String(value);
  const text = typeof value === 'string' && FORMULA_START.test(raw) ? `'${raw}` : raw;
  return NEEDS_QUOTES.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export interface CsvColumn<T> {
  header: string;
  value: (row: T) => unknown;
}

/** The lines of a spreadsheet as text, its titles first. */
export function toCsv<T>(rows: readonly T[], columns: readonly CsvColumn<T>[]): string {
  const head = columns.map((c) => csvCell(c.header)).join(SEPARATOR);
  const body = rows.map((r) => columns.map((c) => csvCell(c.value(r))).join(SEPARATOR));
  return [head, ...body].join('\n');
}
