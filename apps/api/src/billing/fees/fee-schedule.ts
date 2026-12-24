import type { Locale } from '@ecole-saas/shared';
import { BadRequestException } from '@nestjs/common';
import { FeeRecurrence } from '@prisma/client';

import { fromMillimes, splitAmount, toMillimes } from './fee-installment.util';

export interface ScheduleTerms {
  recurrence: FeeRecurrence;
  /** For one month or one quarter when the fee comes back that often, else the whole fee. */
  amount: number;
  /** For a fee that comes back, the number of months or quarters. */
  installments: number;
  /** To collect at registration: taken off the rest. */
  advance: number;
  /** `YYYY-MM-DD`. */
  firstDueDate: string;
  /** The day it is at the school, `YYYY-MM-DD`. */
  today: string;
  /** The language of the school: its families read these labels on their invoices. */
  locale: Locale;
}

export interface PlannedInstallment {
  label: string;
  dueDate: string;
  amount: number;
}

export interface FeeSchedule {
  total: number;
  installments: PlannedInstallment[];
}

/** What a column of amounts can hold: ten figures, three of them after the point. */
const HIGHEST_AMOUNT = 9_999_999.999;
const MONTHS_IN_A_YEAR = 12;
const DUE_DAY = 5;

const MONTHS_APART: Record<FeeRecurrence, number> = { ONCE: 1, MONTHLY: 1, TERM: 3, YEARLY: 1 };
/** Their amount is the one of a period, not of the year. */
const COMES_BACK: readonly FeeRecurrence[] = [FeeRecurrence.MONTHLY, FeeRecurrence.TERM];

const LABELS: Record<Locale, { advance: string; part: string; extra: string }> = {
  fr: { advance: 'Avance', part: 'Tranche', extra: 'Complément' },
  en: { advance: 'Advance', part: 'Instalment', extra: 'Additional amount' },
  es: { advance: 'Anticipo', part: 'Plazo', extra: 'Complemento' },
  ar: { advance: 'تسبقة', part: 'القسط', extra: 'مبلغ إضافي' },
};

/** What is added to a fee once all of it is invoiced. */
export const labelOfExtra = (locale: Locale): string => LABELS[locale].extra;

/** The day of the month on which fees are due: this month's while it has not passed. */
export function firstDueDateAfter(today: string): string {
  const [year, month, day] = partsOf(today);
  return dayOf(year, day > DUE_DAY ? month + 1 : month, DUE_DAY);
}

/**
 * What one pupil owes for a fee, and when. The amounts add up to the total to the
 * millime: what does not divide goes to the first instalment. Nothing is due for
 * a fee of zero, a scholarship.
 */
export function scheduleOf(terms: ScheduleTerms): FeeSchedule {
  const { recurrence, installments, today, locale } = terms;
  assertWithinAYear(terms);
  const periods = COMES_BACK.includes(recurrence) ? installments : 1;
  const total = toMillimes(terms.amount) * periods;
  const advance = toMillimes(terms.advance);
  if (total > toMillimes(HIGHEST_AMOUNT)) throw tooHigh();
  if (advance > total) throw advanceExceedsAmount();

  const parts = splitAmount(fromMillimes(total - advance), installments).map((amount, index) => ({
    label: `${LABELS[locale].part} ${index + 1}`,
    dueDate: monthsAfter(terms.firstDueDate, index * MONTHS_APART[recurrence]),
    amount,
  }));
  const planned = [
    { label: LABELS[locale].advance, dueDate: today, amount: fromMillimes(advance) },
    ...parts,
  ];
  return {
    total: fromMillimes(total),
    installments: planned.filter(({ amount }) => amount > 0),
  };
}

/** The same day some months later, or the last one of a shorter month. */
function monthsAfter(isoDay: string, count: number): string {
  const [year, month, day] = partsOf(isoDay);
  const lastDay = new Date(Date.UTC(year, month + count, 0)).getUTCDate();
  return dayOf(year, month + count, Math.min(day, lastDay));
}

const partsOf = (isoDay: string): [year: number, month: number, day: number] => {
  const [year, month, day] = isoDay.split('-').map(Number);
  return [year!, month!, day!];
};

/** `month` from 1; the thirteenth is January of the next year. */
const dayOf = (year: number, month: number, day: number): string =>
  new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 'YYYY-MM-DD'.length);

function assertWithinAYear({ recurrence, installments }: ScheduleTerms): void {
  if (installments * MONTHS_APART[recurrence] <= MONTHS_IN_A_YEAR) return;
  throw new BadRequestException({
    code: 'FEE_SCHEDULE_TOO_LONG',
    message: "Les échéances d'un frais ne peuvent pas s'étaler sur plus d'une année.",
  });
}

const tooHigh = () =>
  new BadRequestException({
    code: 'FEE_AMOUNT_TOO_HIGH',
    message: "Le total d'un frais ne peut pas atteindre 10 millions de dinars.",
  });

const advanceExceedsAmount = () =>
  new BadRequestException({
    code: 'FEE_ADVANCE_EXCEEDS_AMOUNT',
    message: "L'avance dépasse le montant du frais.",
  });
