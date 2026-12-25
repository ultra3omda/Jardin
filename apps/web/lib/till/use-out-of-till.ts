import { takesCashOf } from '@ecole-saas/shared';

import { useOpenTill } from '@/lib/api/cash-register';
import { useSchoolTimeZone } from '@/lib/api/classroom';
import { useFormats } from '@/lib/i18n/use-formats';

interface Paid {
  /** One of `PAYMENT_METHODS`. */
  method: string;
  /** `YYYY-MM-DD`, or nothing while no day is written. */
  day: string;
}

/** Why cash will be in no till. */
interface OutOfTill {
  /** No till is open. */
  isClosed: boolean;
  /** The day the open till was opened, for cash that changed hands before. */
  openedOn?: string;
}

/**
 * Says before it is recorded what `takeTillFor` of the API will do with the cash. Neither of the
 * two while the open till is not known: the answer says it then.
 */
export function useOutOfTill({ method, day }: Paid): OutOfTill {
  const { data: till } = useOpenTill();
  const timeZone = useSchoolTimeZone();
  const { dayOf } = useFormats();
  if (method !== 'cash' || till === undefined) return { isClosed: false };
  if (till === null) return { isClosed: true };
  const isTaken = !day || takesCashOf(day, till.openedAt, timeZone);
  return { isClosed: false, openedOn: isTaken ? undefined : dayOf(till.openedAt) };
}
