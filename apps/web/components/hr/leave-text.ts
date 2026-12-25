import { useTranslations } from 'next-intl';

import type { LeaveBalance, LeaveRequest } from '@/lib/api/hr';
import { useFormats } from '@/lib/i18n/use-formats';

type Days = Pick<LeaveRequest, 'startDate' | 'endDate'>;

const isOneDay = ({ startDate, endDate }: Days) => startDate.slice(0, 10) === endDate.slice(0, 10);

/** The days of a leave as a sentence says them: « du 04/01/2027 au 06/01/2027 ». */
export function useDaysOff(): (leave: Days) => string {
  const t = useTranslations('hr.days');
  const { day } = useFormats();
  return (leave) =>
    isOneDay(leave)
      ? t('one', { day: day(leave.startDate) })
      : t('between', { first: day(leave.startDate), last: day(leave.endDate) });
}

/** The same in a list of dates, where a single day needs no word around it. */
export function useLeaveDates(): (leave: Days) => string {
  const { day } = useFormats();
  const daysOff = useDaysOff();
  return (leave) => (isOneDay(leave) ? day(leave.startDate) : daysOff(leave));
}

/** How much of the paid leave of a year was taken, and what is left of it. */
export function useBalanceText(): (balance: LeaveBalance) => string {
  const t = useTranslations('hr.leave');
  return ({ year, allowanceDays: allowance, takenDays: count, remainingDays: left }) =>
    left < 0
      ? t('balanceOver', { year, count, allowance, over: -left })
      : t('balanceLeft', { year, count, allowance, left });
}
