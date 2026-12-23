import { currentPeriod, DEFAULT_TIME_ZONE, isoDateIn } from '@ecole-saas/shared';

import type { GradePeriod } from '@/lib/api/grade-periods';
import { useAuthStore } from '@/lib/auth/use-auth-store';

const useSchoolTimeZone = () => useAuthStore((s) => s.tenant?.timezone) ?? DEFAULT_TIME_ZONE;

/** Today (YYYY-MM-DD) where the school is, whatever the clock of this computer. */
export function useSchoolToday(): string {
  return isoDateIn(useSchoolTimeZone());
}

/** Writes the day something happened at, by the clock of the school. */
export function useDayOf(): (instant: string) => string {
  const timeZone = useSchoolTimeZone();
  return (instant) => new Date(instant).toLocaleDateString('fr-FR', { timeZone });
}

/** The term a new test goes in: the one that runs, or the next one once it is closed. */
export function termForNewTest(terms: GradePeriod[], today: string): GradePeriod | null {
  const running = currentPeriod(terms, today);
  if (!running?.isClosed) return running;
  const next = terms.filter((term) => !term.isClosed && term.startDate > running.startDate);
  return currentPeriod(next, today);
}

/** A day of the school calendar (a test, the limits of a term) as it was entered. */
export function dayText(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('fr-FR', { timeZone: 'UTC' });
}
