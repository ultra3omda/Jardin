import type { LeaveBalance, LeaveRequest } from '@/lib/api/hr';
import { formatDay } from '@/lib/ui/format-day';
import { countOf } from '@/lib/ui/count-of';

type Days = Pick<LeaveRequest, 'startDate' | 'endDate'>;

/** `04/01/2027 → 06/01/2027`, or the one day. */
export function leaveDays({ startDate, endDate }: Days): string {
  const [first, last] = [formatDay(startDate), formatDay(endDate)];
  return first === last ? first : `${first} → ${last}`;
}

/** The same in a sentence: `du 04/01/2027 au 06/01/2027`. */
export function whenOff({ startDate, endDate }: Days): string {
  const [first, last] = [formatDay(startDate), formatDay(endDate)];
  return first === last ? `le ${first}` : `du ${first} au ${last}`;
}

export function balanceText({
  year,
  allowanceDays,
  takenDays,
  remainingDays,
}: LeaveBalance): string {
  const left =
    remainingDays < 0 ? `soit ${-remainingDays} de trop` : `il en reste ${remainingDays}`;
  const taken = countOf(takenDays, 'jour pris', 'jours pris');
  return `Congés payés en ${year} : ${taken} sur ${allowanceDays}, ${left}.`;
}
