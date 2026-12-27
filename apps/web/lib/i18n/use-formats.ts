'use client';

import { DEFAULT_TIME_ZONE, formatDateTimeIn, formatMoney, intlLocaleOf } from '@ecole-saas/shared';
import { useLocale } from 'next-intl';
import { useMemo } from 'react';

import type { Locale } from '@/i18n';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { readNumber } from '@/lib/ui/read-number';

type DateOptions = Intl.DateTimeFormatOptions;

const DAY: DateOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };
const LONG_DAY: DateOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
/** From 00 to 23 in every language, as on a timetable. */
const TIME: DateOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
const MOMENT: DateOptions = { day: '2-digit', month: 'short', year: 'numeric', ...TIME };

/** What sets the thousands of `money` apart, besides a space. The last one is on Arabic keyboards. */
const THOUSANDS: Record<Locale, string> = {
  fr: '\u066c',
  en: ',\u066c',
  es: '.\u066c',
  ar: '.\u066c',
};

const MINUTE_S = 60;
const HOUR_S = 60 * MINUTE_S;
const DAY_S = 24 * HOUR_S;

/** How days, hours, amounts and lists are written for the reader of a page, and typed by them. */
export interface Formats {
  /** A day of the calendar (`2019-03-08`), such as a birth date: it has no hour, and never moves. */
  day: (isoDate: string, options?: DateOptions) => string;
  /** The same as a title says it: « jeudi 15 octobre 2026 ». */
  longDay: (isoDate: string) => string;
  /** « lundi », for a sentence: 1 is Monday. */
  weekday: (dayOfWeek: number) => string;
  /** « Lundi », for a heading or a choice. */
  weekdayTitle: (dayOfWeek: number) => string;
  /** The day of an instant, by the clock of the school. */
  dayOf: (instant: string, options?: DateOptions) => string;
  /** The same as a title says it: « jeudi 15 octobre 2026 ». */
  longDayOf: (instant: string) => string;
  /** The hour of an instant, by the clock of the school. */
  time: (instant: string) => string;
  /** Both: « 16 oct. 2026, 14:30 ». */
  moment: (instant: string) => string;
  /** « il y a 5 min », for an instant of the past. */
  ago: (instant: string, now?: number) => string;
  /** An amount with its currency. The API sends some as text. */
  money: (amount: number | string, currency?: string) => string;
  /** The amount somebody typed the way `money` writes it: see `readNumber`. */
  readAmount: (typed: string) => number | null;
  number: (value: number, options?: Intl.NumberFormatOptions) => string;
  /** A mark, a scale or a coefficient, as it was given: « 12,5 ». Or with that many decimals. */
  mark: (score: number, decimals?: number) => string;
  /** An average, always with two decimals as on the report card: « 12,50 ». */
  average: (average: number | null) => string;
  /** « gluten, lait », with the comma of the language. What is not known is left out. */
  list: (items: readonly (string | null | undefined)[]) => string;
  /** « la direction, le personnel et les parents », inside a sentence. */
  and: (items: readonly string[]) => string;
}

export function formatsOf(locale: Locale, timeZone: string): Formats {
  const intlLocale = intlLocaleOf(locale);
  const day: Formats['day'] = (isoDate, options = DAY) =>
    formatDateTimeIn('UTC', new Date(isoDate.slice(0, 10)), locale, options);
  const at = (instant: string, options: DateOptions) =>
    formatDateTimeIn(timeZone, new Date(instant), locale, options);
  // The first of January 2024 was a Monday.
  const weekday = (dayOfWeek: number) => day(`2024-01-0${dayOfWeek}`, { weekday: 'long' });
  const withDecimals = (text: string) => (locale === 'en' ? text : text.replace('.', ','));

  return {
    day,
    longDay: (isoDate) => day(isoDate, LONG_DAY),
    weekday,
    weekdayTitle: (dayOfWeek) => asTitle(weekday(dayOfWeek), intlLocale),
    dayOf: (instant, options = DAY) => at(instant, options),
    longDayOf: (instant) => at(instant, LONG_DAY),
    time: (instant) => at(instant, TIME),
    moment: (instant) => at(instant, MOMENT),
    ago: (instant, now) => timeAgo(intlLocale, instant, now),
    money: (amount, currency) => formatMoney(Number(amount), currency, locale),
    readAmount: (typed) => readNumber(typed, THOUSANDS[locale]),
    number: (value, options) => value.toLocaleString(intlLocale, options),
    mark: (score, decimals) =>
      withDecimals(decimals === undefined ? String(score) : score.toFixed(decimals)),
    average: (average) => (average === null ? '—' : withDecimals(average.toFixed(2))),
    list: (items) =>
      listed(
        items.filter((item) => item != null),
        locale,
      ),
    and: (items) => new Intl.ListFormat(intlLocale, { type: 'conjunction' }).format(items),
  };
}

/**
 * In Arabic each item is set apart (FSI, PDI): beside a name in Latin letters, the end of one
 * would mix with the figures of the next, and « Tranche 1، 05/11/2026 » would be read upside down.
 */
const listed = (items: readonly string[], locale: Locale) =>
  locale === 'ar' ? items.map(setApart).join('، ') : items.join(', ');

const setApart = (item: string) =>
  /^\u2068[^\u2069]*\u2069$/.test(item) ? item : `\u2068${item}\u2069`;

const asTitle = (text: string, intlLocale: string) =>
  text.charAt(0).toLocaleUpperCase(intlLocale) + text.slice(1);

function timeAgo(intlLocale: string, instant: string, now = Date.now()): string {
  const seconds = Math.floor((now - new Date(instant).getTime()) / 1000);
  // The clock of a computer is never quite right: a moment to come is now too.
  if (seconds < MINUTE_S) {
    return new Intl.RelativeTimeFormat(intlLocale, { numeric: 'auto' }).format(0, 'second');
  }
  const words = new Intl.RelativeTimeFormat(intlLocale, { style: 'short' });
  if (seconds < HOUR_S) return words.format(-Math.floor(seconds / MINUTE_S), 'minute');
  if (seconds < DAY_S) return words.format(-Math.floor(seconds / HOUR_S), 'hour');
  return words.format(-Math.floor(seconds / DAY_S), 'day');
}

/** Those of the page: in its language, by the clock of the school of the person. */
export function useFormats(): Formats {
  const locale = useLocale();
  const timeZone = useAuthStore((s) => s.tenant?.timezone) ?? DEFAULT_TIME_ZONE;
  return useMemo(() => formatsOf(locale, timeZone), [locale, timeZone]);
}
