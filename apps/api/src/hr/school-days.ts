import { isoDateIn } from '@ecole-saas/shared';
import { BadRequestException } from '@nestjs/common';

import { toDateColumn } from '../attendance/classroom/calendar-day';
import { REFUSAL } from './hr-refusals';

const DAY_LENGTH = 'YYYY-MM-DD'.length;

/**
 * The day a client means, as it is kept: its midnight in UTC. The phones send the midnight of
 * where they are, which is still the day before in UTC.
 */
export function schoolDayOf(sent: string, timeZone: string): Date {
  if (sent.length === DAY_LENGTH) return toDateColumn(sent);
  // `2026-09-01T10` is written by the book (ISO 8601), and JavaScript cannot read it.
  const instant = new Date(sent);
  if (Number.isNaN(instant.getTime())) throw new BadRequestException(REFUSAL.DAY_NOT_READABLE);
  return toDateColumn(isoDateIn(timeZone, instant));
}

/** The same for a day already kept, some of them written before days were kept that way. */
export function schoolDay(kept: Date, timeZone: string): Date {
  return toDateColumn(isoDateIn(timeZone, kept));
}

export function assertInOrder(start: Date, end: Date | null): void {
  if (end && end < start) throw new BadRequestException(REFUSAL.END_BEFORE_START);
}
