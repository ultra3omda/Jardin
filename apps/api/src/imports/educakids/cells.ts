/** A cell of an EducaKids export, as its JSON holds it. */
export type Cell = string | number | boolean | null | undefined;

const MILLIMES_IN_A_DINAR = 1000;
/** What the column of an amount can hold: `Decimal(10, 3)`. */
const HIGHEST_MILLIMES = 9_999_999_999;

const WITH_THOUSANDS = /^\d{1,3}(?: \d{3})+(?:[.,]\d+)?$/;
const PLAIN_NUMBER = /^\d+(?:[.,]\d+)?$/;
/** « 1,250 »: one dinar and 250 millimes, or one thousand two hundred and fifty dinars. */
const TWO_READINGS = /^([1-9]\d{0,2})[.,](\d{3})$/;
/** In dinars. Nobody pays more at once: above it, « 35,000 » can only be thirty-five dinars. */
const HIGHEST_LIKELY_PAYMENT = 20_000;

/** The day comes first in an ISO date, which may go on with a time zone or a time. */
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})(?:Z|[+-]\d{2}:\d{2}|[T ].*)?$/;
const FRENCH_DAY = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
const EARLIEST_YEAR = 1930;
const LATEST_YEAR = 2100;

/** On one line, without the control characters: PostgreSQL refuses a text that holds a NUL. */
export function textOf(cell: Cell): string {
  const text = cell === null || cell === undefined ? '' : String(cell);
  return text.replace(/[\s\p{Cc}]+/gu, ' ').trim();
}

/**
 * An amount, in millimes so that sums stay exact. Null when the text is not wholly
 * a number, can be read in two ways, or is not a payment: an amount is never guessed.
 */
export function readMillimes(cell: Cell): number | null {
  const dinars = typeof cell === 'number' ? cell : dinarsIn(textOf(cell));
  const millimes = Math.round(dinars * MILLIMES_IN_A_DINAR);
  return millimes > 0 && millimes <= HIGHEST_MILLIMES ? millimes : null;
}

/** The amount as the database and the report write it: « 1250.500 ». */
export function inDinars(millimes: number): string {
  return (millimes / MILLIMES_IN_A_DINAR).toFixed(3);
}

/** A day of the calendar as `YYYY-MM-DD`, or null. */
export function readDay(cell: Cell): string | null {
  const text = textOf(cell);
  const [, year, month, day] = ISO_DAY.exec(text) ?? [];
  if (year) return calendarDay(year, month, day);
  const [, frenchDay, frenchMonth, frenchYear] = FRENCH_DAY.exec(text) ?? [];
  return calendarDay(frenchYear, frenchMonth, frenchDay);
}

function dinarsIn(text: string): number {
  const [, whole = '', rest = ''] = TWO_READINGS.exec(text) ?? [];
  if (whole && Number(whole + rest) <= HIGHEST_LIKELY_PAYMENT) return Number.NaN;
  if (!WITH_THOUSANDS.test(text) && !PLAIN_NUMBER.test(text)) return Number.NaN;
  return Number(text.replace(/ /g, '').replace(',', '.'));
}

function calendarDay(year = '', month = '', day = ''): string | null {
  const isPlausible = Number(year) >= EARLIEST_YEAR && Number(year) <= LATEST_YEAR;
  if (!isPlausible) return null;
  const iso = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00Z`);
  // `2026-02-30` is a date for JavaScript, but not the same one.
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso ? null : iso;
}
