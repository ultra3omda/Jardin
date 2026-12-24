/**
 * Calendar rules shared by the API, the web and the mobile app.
 *
 * A school lives by its own clock: "today", "this school year" and "the current
 * term" are computed in the time zone of the school, never in the one of the
 * server (UTC) or of the device. Days travel as `YYYY-MM-DD` strings, instants
 * as ISO strings with an offset.
 */

import type { Locale } from './index';

/** Tunisia keeps UTC+1 all year round. */
export const DEFAULT_TIME_ZONE = 'Africa/Tunis';

/** A school year is prepared from August on: August 2026 belongs to 2026-2027. */
const SCHOOL_YEAR_FIRST_MONTH = 8;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;
const SCHOOL_YEAR = /^(\d{4})-(\d{4})$/;

const INTL_LOCALES: Record<Locale, string> = {
  fr: 'fr-FR',
  en: 'en-GB',
  ar: 'ar-TN',
  es: 'es-ES',
};

/** `ar` → `ar-TN`: the way dates and numbers are written for the readers of a language. */
export function intlLocaleOf(locale: Locale): string {
  return INTL_LOCALES[locale];
}

const wallClocks = new Map<string, Intl.DateTimeFormat>();

function wallClockFormat(timeZone: string): Intl.DateTimeFormat {
  const known = wallClocks.get(timeZone);
  if (known) return known;
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  wallClocks.set(timeZone, format);
  return format;
}

/** What a clock on the wall shows in `timeZone` at that instant, read as if it were UTC. */
function wallClockAsUtc(timeZone: string, at: Date): number {
  const read: Record<string, number> = {};
  for (const { type, value } of wallClockFormat(timeZone).formatToParts(at)) {
    read[type] = Number(value);
  }
  return Date.UTC(read.year, read.month - 1, read.day, read.hour, read.minute, read.second);
}

/** The instant at which a clock in `timeZone` shows the given local time. */
function instantOf(timeZone: string, localAsUtc: number): Date {
  const offsetAt = (instant: number): number =>
    wallClockAsUtc(timeZone, new Date(instant)) - instant;
  // The offset is looked up at a first estimate, then again at the corrected
  // instant, which settles the days on which the clocks change.
  const estimate = localAsUtc - offsetAt(localAsUtc);
  return new Date(localAsUtc - offsetAt(estimate));
}

/** Calendar day (`YYYY-MM-DD`) in the given time zone. */
export function isoDateIn(timeZone: string, at: Date = new Date()): string {
  return new Date(wallClockAsUtc(timeZone, at)).toISOString().slice(0, 10);
}

/** First and last instants of a calendar day in the given time zone; `end` is excluded. */
export function dayRangeIn(timeZone: string, isoDate: string): { start: Date; end: Date } {
  const match = ISO_DATE.exec(isoDate);
  if (!match) throw new Error(`Expected a YYYY-MM-DD date, got "${isoDate}"`);
  const [year, month, day] = match.slice(1).map(Number);
  return {
    start: instantOf(timeZone, Date.UTC(year, month - 1, day)),
    end: instantOf(timeZone, Date.UTC(year, month - 1, day + 1)),
  };
}

/** Turns the value of a `datetime-local` field, meant as school time, into an instant. */
export function localDateTimeToIso(value: string, timeZone: string): string {
  const match = LOCAL_DATE_TIME.exec(value);
  if (!match) throw new Error(`Expected a local YYYY-MM-DDTHH:mm value, got "${value}"`);
  const [year, month, day, hour, minute, second = 0] = match
    .slice(1)
    .filter((part) => part !== undefined)
    .map(Number);
  return instantOf(timeZone, Date.UTC(year, month - 1, day, hour, minute, second)).toISOString();
}

/** Date and time as people of the school read them. */
export function formatDateTimeIn(
  timeZone: string,
  at: Date,
  locale: Locale,
  options: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  },
): string {
  return new Intl.DateTimeFormat(intlLocaleOf(locale), { ...options, timeZone }).format(at);
}

/** School year (`2026-2027`) a calendar day belongs to. */
export function schoolYearOf(isoDate: string): string {
  const match = ISO_DATE.exec(isoDate);
  if (!match) throw new Error(`Expected a YYYY-MM-DD date, got "${isoDate}"`);
  const year = Number(match[1]);
  const first = Number(match[2]) >= SCHOOL_YEAR_FIRST_MONTH ? year : year - 1;
  return `${first}-${first + 1}`;
}

/** School year running today in the given time zone. */
export function currentSchoolYear(
  timeZone: string = DEFAULT_TIME_ZONE,
  at: Date = new Date(),
): string {
  return schoolYearOf(isoDateIn(timeZone, at));
}

/** School year `offset` years after (or before) the given one. */
export function schoolYearFrom(schoolYear: string, offset: number): string {
  const match = SCHOOL_YEAR.exec(schoolYear);
  if (!match || Number(match[2]) !== Number(match[1]) + 1) {
    throw new Error(`Expected a YYYY-YYYY school year, got "${schoolYear}"`);
  }
  const first = Number(match[1]) + offset;
  return `${first}-${first + 1}`;
}

export interface DatedPeriod {
  startDate: string | Date;
  endDate: string | Date;
}

const dayOf = (value: string | Date): string =>
  (typeof value === 'string' ? value : value.toISOString()).slice(0, 10);

/**
 * The term a day belongs to: the one that contains it, else the last one
 * already started (holidays between two terms), else the first one to come.
 * Being open or closed plays no part: a school creates its three terms in
 * September and all of them are open.
 */
export function currentPeriod<T extends DatedPeriod>(
  periods: readonly T[],
  today: string,
): T | null {
  const ordered = [...periods].sort((a, b) => dayOf(a.startDate).localeCompare(dayOf(b.startDate)));
  const started = ordered.filter((period) => dayOf(period.startDate) <= today);
  const containing = started.filter((period) => dayOf(period.endDate) >= today);
  return containing.at(-1) ?? started.at(-1) ?? ordered[0] ?? null;
}
