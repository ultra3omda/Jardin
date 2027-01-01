import { nextSalary, salaryOn } from '@ecole-saas/shared';

import type { EmploymentContract, LeaveBalance, LeaveRequest, OfEmployee } from '@/lib/api/hr';
import { formatDay } from '@/lib/api/school-day';
import i18n from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';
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

/** « à partir du 01/09/2026 », or « du 01/09/2026 au 30/06/2027 » when the contract has an end. */
export function contractDays({ startDate, endDate }: EmploymentContract): string {
  const first = formatDay(startDate);
  return endDate
    ? i18n.t('hr.days.between', { first, last: formatDay(endDate) })
    : i18n.t('hr.days.since', { day: first });
}

/**
 * What a contract pays today, and the next change: « Salaire de base : 1 450,500 TND, depuis le
 * 01/01/2027 », then « 1 500,000 TND dès le 01/09/2027 ».
 */
export function salaryLines(contract: EmploymentContract, today: string): string[] {
  const { baseSalary, since } = salaryOn(contract, today);
  const next = nextSalary(contract, today);
  const now = labelledAmount(i18n.t('hr.contracts.baseSalary'), baseSalary, contract.currency);
  return [
    since ? listOf([now, i18n.t('hr.contracts.salarySince', { day: formatDay(since) })]) : now,
    ...(next
      ? [
          i18n.t('hr.contracts.salaryFrom', {
            salary: formatAmount(Number(next.baseSalary), contract.currency),
            day: formatDay(next.effectiveOn),
          }),
        ]
      : []),
  ];
}

export type ContractStanding = 'COMING' | 'RUNNING' | 'OVER';

/** Where a contract stands today: once its term has come it is over, closed by somebody or not. */
export function standingOf(
  { status, startDate, endDate }: Pick<EmploymentContract, 'status' | 'startDate' | 'endDate'>,
  today: string,
): ContractStanding {
  if (status === 'ENDED' || (endDate && endDate.slice(0, 10) < today)) return 'OVER';
  return startDate.slice(0, 10) > today ? 'COMING' : 'RUNNING';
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
