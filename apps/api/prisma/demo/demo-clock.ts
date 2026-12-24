/**
 * The calendar of the demo schools. A prospect opens them on any day of the year:
 * everything in them is dated from the day they are written, never from a date
 * typed in the code.
 */
import {
  DEFAULT_TIME_ZONE,
  formatDateTimeIn,
  isoDateIn,
  localDateTimeToIso,
  schoolYearOf,
  type Locale,
} from '@ecole-saas/shared';

import { isPublicHoliday } from './holidays';

/** The schools are in Tunisia, and so is their clock. */
export const DEMO_TIME_ZONE = DEFAULT_TIME_ZONE;

const DAY_MS = 24 * 60 * 60 * 1000;
const SUNDAY = 7;

/** A term always has something behind it to show, and something ahead to prepare. */
const TERM_DAYS_BEHIND = 35;
const TERM_DAYS_AHEAD = 14;

const PAST_DAYS = 10;
const NEXT_DAYS = 12;
/** Two weeks from Monday to Saturday; a holiday among them is made up for by the day after. */
const MEAL_DAYS = 12;

/** The day of the month families pay on, as in the fee schedules of Klasso. */
const DUE_DAY = 5;

export interface DemoTerm {
  name: string;
  startDate: string;
  endDate: string;
  isClosed: boolean;
}

export interface DemoClock {
  /** The instant the school is written at: nothing that is done may come after it. */
  now: Date;
  /** The day it is in the school (`YYYY-MM-DD`), like every day below. */
  today: string;
  schoolYear: string;
  terms: DemoTerm[];
  /** The term that is running. */
  term: DemoTerm;
  /** The last ten school days before today, the closest first. */
  pastDays: string[];
  /** The next school days after today, the closest first. */
  nextDays: string[];
  /** The school days of this week and the next. */
  mealDays: string[];
}

/** The present instant, or the one of `SEED_NOW` to see the demo on another day. */
export function demoNow(env: { SEED_NOW?: string } = process.env): Date {
  if (!env.SEED_NOW) return new Date();
  const asked = new Date(env.SEED_NOW);
  if (Number.isNaN(asked.getTime())) {
    throw new Error(`SEED_NOW must be a date such as 2026-12-23, got "${env.SEED_NOW}"`);
  }
  return asked;
}

export function clockAt(now: Date): DemoClock {
  const today = isoDateIn(DEMO_TIME_ZONE, now);
  const schoolYear = schoolYearOf(today);
  const { terms, running } = termsOf(schoolYear, today);
  return {
    now,
    today,
    schoolYear,
    terms,
    term: terms[running],
    pastDays: schoolDaysFrom(today, -1, PAST_DAYS),
    nextDays: schoolDaysFrom(today, 1, NEXT_DAYS),
    mealDays: schoolDaysFrom(addDays(today, -weekdayOf(today)), 1, MEAL_DAYS),
  };
}

export function addDays(day: string, count: number): string {
  return new Date(Date.parse(day) + count * DAY_MS).toISOString().slice(0, 10);
}

/** 1 for Monday to 7 for Sunday, as in the timetables. */
export function weekdayOf(day: string): number {
  return new Date(day).getUTCDay() || SUNDAY;
}

/** Lessons are given from Monday to Saturday, but on the holidays of the whole country. */
export function isSchoolDay(day: string): boolean {
  return weekdayOf(day) !== SUNDAY && !isPublicHoliday(day);
}

/** That day, or the closest one on which the school is open: before it (-1) or after it (1). */
export function openDay(day: string, step: 1 | -1): string {
  return isSchoolDay(day) ? day : openDay(addDays(day, step), step);
}

/** The instant at which a clock of the school shows that time (`08:15`). */
export function instantAt(day: string, time: string): Date {
  return new Date(localDateTimeToIso(`${day}T${time}`, DEMO_TIME_ZONE));
}

/** A day of the coming weeks as people say it: "mardi 1er décembre", "الثلاثاء، 1 ديسمبر". */
export function sayDay(day: string, locale: Locale = 'fr'): string {
  const said = formatDateTimeIn('UTC', new Date(day), locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return locale === 'fr' ? said.replace(' 1 ', ' 1er ') : said;
}

/** The same day of another month; meant for days that every month has. */
export function addMonths(day: string, count: number): string {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + count, date)).toISOString().slice(0, 10);
}

/** The last day of payment that is over. */
export function lastDueDay(today: string): string {
  const ofThisMonth = `${today.slice(0, 7)}-${String(DUE_DAY).padStart(2, '0')}`;
  return ofThisMonth < today ? ofThisMonth : addMonths(ofThisMonth, -1);
}

/** The month (`YYYY-MM`) that was `count` months ago. */
export function monthBefore(today: string, count: number): string {
  return addMonths(`${today.slice(0, 7)}-01`, -count).slice(0, 7);
}

function schoolDaysFrom(today: string, step: 1 | -1, count: number): string[] {
  const days: string[] = [];
  for (let day = addDays(today, step); days.length < count; day = addDays(day, step)) {
    if (isSchoolDay(day)) days.push(day);
  }
  return days;
}

/**
 * Three terms without a gap. The one that is running makes room on both sides:
 * on its first day it would have no lesson, no grade and no payment to show.
 */
function termsOf(schoolYear: string, today: string): { terms: DemoTerm[]; running: number } {
  const [first, second] = schoolYear.split('-');
  const usual = [`${first}-09-01`, `${second}-01-04`, `${second}-04-01`, `${second}-07-01`];
  const running = Math.max(usual.slice(0, 3).filter((start) => start <= today).length - 1, 0);

  const starts = usual.map((start, i) => {
    if (i === running) return earliest(start, addDays(today, -TERM_DAYS_BEHIND));
    if (i === running + 1) return latest(start, addDays(today, TERM_DAYS_AHEAD + 1));
    return start;
  });
  const terms = starts.slice(0, 3).map((startDate, i) => ({
    name: `Trimestre ${i + 1}`,
    startDate,
    endDate: addDays(starts[i + 1], -1),
    isClosed: i < running,
  }));
  return { terms, running };
}

const earliest = (a: string, b: string): string => (a < b ? a : b);
const latest = (a: string, b: string): string => (a > b ? a : b);
