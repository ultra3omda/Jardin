import { ValidateBy, type ValidationOptions } from 'class-validator';

const DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

function isCalendarDay(value: unknown): boolean {
  if (typeof value !== 'string' || !DAY_SHAPE.test(value)) return false;
  const day = new Date(value);
  // 30 February is read as 2 March: the day must come back unchanged.
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value);
}

/** A day that exists, `YYYY-MM-DD`, without a time: the column holds a day only. */
export function IsCalendarDay(options?: ValidationOptions): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isCalendarDay',
      validator: {
        validate: isCalendarDay,
        defaultMessage: (args) => `${args?.property ?? 'date'} must be an existing day, YYYY-MM-DD`,
      },
    },
    options,
  );
}
