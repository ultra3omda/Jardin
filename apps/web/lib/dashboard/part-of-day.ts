import type { SchoolClock } from '@/lib/api/school-clock';

export type PartOfDay = 'morning' | 'afternoon' | 'evening';

const MORNING_FROM = 5;
const AFTERNOON_FROM = 12;
const EVENING_FROM = 18;
/** Where the hour stands in `YYYY-MM-DDTHH:mm`. */
const HOUR = [11, 13] as const;

/** Which greeting suits the hour of the school, not that of the computer. */
export function partOfDay(clock: SchoolClock, now: Date = new Date()): PartOfDay {
  const hour = Number(clock.toField(now.toISOString()).slice(...HOUR));
  if (hour < MORNING_FROM || hour >= EVENING_FROM) return 'evening';
  return hour < AFTERNOON_FROM ? 'morning' : 'afternoon';
}
