import type { LeaveBalance, LeaveRequest, OfEmployee } from '@/lib/api/hr';
import { formatDay } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';
import { formatAmount } from '@/lib/school/money';

/** Who an entry is about, and whether they still work here. */
export function whoseEntry({
  employeeName: name,
  employeeActive,
}: Omit<OfEmployee, 'userId'>): string {
  return employeeActive ? name : i18n.t('hr.whoLeft', { name });
}

/** « Salaire de base : 1 450,500 TND », from the decimal text of the API. */
export function labelledAmount(label: string, amount: string, currency: string): string {
  return i18n.t('common.labelled', { label, value: formatAmount(Number(amount), currency) });
}

/** « du 04/01/2027 au 06/01/2027 », or « le 04/01/2027 ». */
export function daysOff({
  startDate,
  endDate,
}: Pick<LeaveRequest, 'startDate' | 'endDate'>): string {
  const [first, last] = [formatDay(startDate), formatDay(endDate)];
  return first === last
    ? i18n.t('hr.days.one', { day: first })
    : i18n.t('hr.days.between', { first, last });
}

/** The same with their number: « du 04/01/2027 au 06/01/2027 (3 jours) ». */
export function daysOffCounted(leave: LeaveRequest): string {
  return i18n.t('hr.leave.daysCounted', { days: daysOff(leave), count: leave.days });
}

/** How much of the paid leave of a year was taken, and what is left of it. */
export function balanceText({
  year,
  allowanceDays: allowance,
  takenDays: count,
  remainingDays: left,
}: LeaveBalance): string {
  return left < 0
    ? i18n.t('hr.leave.balanceOver', { year, count, allowance, over: -left })
    : i18n.t('hr.leave.balanceLeft', { year, count, allowance, left });
}

/** `2026-11` in words: "novembre 2026". */
export function monthText(period: string): string {
  return formatDay(`${period}-01`, { month: 'long', year: 'numeric' });
}
