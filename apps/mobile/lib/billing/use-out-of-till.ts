import { isoDateIn, takesCashOf, type PaymentMethod } from '@ecole-saas/shared';

import { useCurrentSession } from '@/lib/api/cash-register';
import { formatDay, isCalendarDay, useSchoolTimeZone } from '@/lib/api/school-day';
import { useAuthStore } from '@/lib/auth/store';

interface Paid {
  method: PaymentMethod;
  /** As it is typed: it may not be a day yet. */
  day: string;
}

/** Why cash will be in no cash desk. */
interface OutOfTill {
  /** None is open. */
  isClosed: boolean;
  /** The day the open one was opened, for cash that changed hands before. */
  openedOn?: string;
}

/**
 * Says before it is recorded what the API will do with the cash. Neither of the two while the open
 * cash desk is not known: the answer says it then.
 */
export function useOutOfTill({ method, day }: Paid): OutOfTill {
  const { data: till } = useCurrentSession(useAuthStore((s) => s.user?.role));
  const timeZone = useSchoolTimeZone();
  if (method !== 'cash' || till === undefined) return { isClosed: false };
  if (till === null) return { isClosed: true };
  if (!isCalendarDay(day) || takesCashOf(day, till.openedAt, timeZone)) return { isClosed: false };
  return { isClosed: false, openedOn: formatDay(isoDateIn(timeZone, new Date(till.openedAt))) };
}
