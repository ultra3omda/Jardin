'use client';

import {
  DEFAULT_TIME_ZONE,
  formatDateTimeIn,
  isoDateIn,
  localDateTimeToIso,
} from '@ecole-saas/shared';
import { useMemo } from 'react';

import { useAuthStore } from '@/lib/auth/use-auth-store';

const HOUR_AND_MINUTE = { hour: '2-digit', minute: '2-digit' } as const;
const DAY_AND_TIME = {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  ...HOUR_AND_MINUTE,
} as const;

/** The time people type and read: that of the school, whatever their computer says. */
export interface SchoolClock {
  /** Today, `YYYY-MM-DD`. */
  today: () => string;
  /** What a `datetime-local` field shows for an instant of the API. */
  toField: (instant: string) => string;
  /**
   * The instant to send for a `datetime-local` field. `before` is the one the
   * field was filled with: it has seconds that a field cannot show, and is given
   * back as it was when nobody changed it.
   */
  toInstant: (field: string, before?: string | null) => string;
  /** An instant as people read it in a list. */
  show: (instant: string) => string;
}

export function schoolClock(timeZone: string): SchoolClock {
  const toField = (instant: string): string => {
    const at = new Date(instant);
    return `${isoDateIn(timeZone, at)}T${formatDateTimeIn(timeZone, at, 'fr', HOUR_AND_MINUTE)}`;
  };
  return {
    today: () => isoDateIn(timeZone),
    toField,
    toInstant: (field, before) =>
      before && toField(before) === field ? before : localDateTimeToIso(field, timeZone),
    show: (instant) => formatDateTimeIn(timeZone, new Date(instant), 'fr', DAY_AND_TIME),
  };
}

export function useSchoolClock(): SchoolClock {
  const timeZone = useAuthStore((s) => s.tenant?.timezone) ?? DEFAULT_TIME_ZONE;
  return useMemo(() => schoolClock(timeZone), [timeZone]);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The calendar day (`YYYY-MM-DD`) so many days after another; before it with a negative number. */
export function addDays(day: string, count: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + count * DAY_MS).toISOString().slice(0, 10);
}

/** A calendar day (`YYYY-MM-DD`) as people write it. It has no hour, hence no time zone. */
export function formatDay(day: string, options?: Intl.DateTimeFormatOptions): string {
  const midnight = new Date(`${day.slice(0, 10)}T00:00:00Z`);
  return midnight.toLocaleDateString('fr-FR', { ...options, timeZone: 'UTC' });
}
