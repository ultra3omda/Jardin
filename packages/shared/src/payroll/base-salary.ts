import { partOf } from './millimes';
import { PAYSLIP_LINE_CODES } from './types';
import type { ComputedLine, PaySegment } from './types';

const MINUTES_PER_HOUR = 60;

/** Days of a `YYYY-MM` month. */
export function daysInMonth(period: string): number {
  const [year, month] = period.split('-').map(Number);
  // Day 0 of the next month is the last day of this one.
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Days of the month under a monthly salary; `null` when all of it is paid by the hour. */
export function coveredDaysOf(segments: readonly PaySegment[]): number | null {
  const days = segments.flatMap((segment) =>
    'coveredDays' in segment ? [segment.coveredDays] : [],
  );
  return days.length === 0 ? null : days.reduce((sum, count) => sum + count, 0);
}

/**
 * The base salary, one line for each part of the month. A salary is counted in calendar days
 * covered, over the days of the month: a convention, for the accountant to confirm.
 */
export function baseSalaryLines(segments: readonly PaySegment[], period: string): ComputedLine[] {
  const monthDays = daysInMonth(period);
  return segments.map((segment) =>
    'hourlyRate' in segment
      ? {
          code: PAYSLIP_LINE_CODES.hourlyPay,
          base: segment.hourlyRate,
          rate: null,
          amount: partOf(segment.hourlyRate, segment.minutes, MINUTES_PER_HOUR),
        }
      : {
          code: PAYSLIP_LINE_CODES.baseSalary,
          base: segment.monthlySalary,
          rate: null,
          amount: partOf(segment.monthlySalary, segment.coveredDays, monthDays),
        },
  );
}
