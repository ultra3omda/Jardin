import { Transform } from 'class-transformer';
import { ValidateBy, ValidateIf, type ValidationOptions } from 'class-validator';

const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/;
const INSTANT_SHAPE = /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

function isCalendarDay(value: unknown): boolean {
  if (typeof value !== 'string' || !DAY_SHAPE.test(value)) return false;
  const day = new Date(value);
  // 30 February is read as 2 March: the day must come back unchanged.
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value);
}

function isInstant(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const day = INSTANT_SHAPE.exec(value)?.[1];
  return isCalendarDay(day) && !Number.isNaN(Date.parse(value));
}

function validated(
  name: string,
  validate: (value: unknown) => boolean,
  expected: string,
  options?: ValidationOptions,
): PropertyDecorator {
  const defaultMessage = (args?: { property: string }): string =>
    `${args?.property ?? 'value'} must be ${expected}`;
  return ValidateBy({ name, validator: { validate, defaultMessage } }, options);
}

/** A day that exists, without a time: the column holds a day only. */
export function IsCalendarDay(options?: ValidationOptions): PropertyDecorator {
  return validated('isCalendarDay', isCalendarDay, 'an existing day, YYYY-MM-DD', options);
}

/**
 * A moment, with its zone. The bare value of a form ("09:30") is refused: it
 * would be read in the zone of the server, not in that of the school.
 */
export function IsInstant(options?: ValidationOptions): PropertyDecorator {
  return validated('isInstant', isInstant, 'an ISO 8601 date and time with its zone', options);
}

/** On an optional field: a form sends '' when it is emptied, which means "no value". */
export function BlankToNull(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) => (value === '' ? null : value));
}

/**
 * On a change: the field may be left out but not emptied. `@IsOptional()` would
 * let null through, and `new Date(null)` is 1 January 1970.
 */
export function MayBeLeftOut(): PropertyDecorator {
  return ValidateIf((_dto: object, value: unknown) => value !== undefined);
}
