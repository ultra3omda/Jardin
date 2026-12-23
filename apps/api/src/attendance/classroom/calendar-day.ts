import { applyDecorators } from '@nestjs/common';
import { IsISO8601, Matches } from 'class-validator';

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A day of the calendar as `YYYY-MM-DD`: neither a time, nor a day that does not exist. */
export function IsCalendarDay(): PropertyDecorator {
  return applyDecorators(
    Matches(DAY_PATTERN, { message: '$property doit être une date au format AAAA-MM-JJ.' }),
    IsISO8601({ strict: true }, { message: "$property est une date qui n'existe pas." }),
  );
}

/** What a DATE column holds for a day: its midnight in UTC, whatever the zone of the school. */
export function toDateColumn(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export function fromDateColumn(date: Date): string {
  return date.toISOString().slice(0, 'YYYY-MM-DD'.length);
}
