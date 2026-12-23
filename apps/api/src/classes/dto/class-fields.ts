import { Transform } from 'class-transformer';
import { ValidateBy } from 'class-validator';

const SCHOOL_YEAR = /^(\d{4})-(\d{4})$/;

/** `2026-2027`: two years that follow each other. */
function isSchoolYear(value: unknown): boolean {
  const years = typeof value === 'string' ? SCHOOL_YEAR.exec(value) : null;
  return years !== null && Number(years[2]) === Number(years[1]) + 1;
}

export function IsSchoolYear(): PropertyDecorator {
  return ValidateBy({
    name: 'isSchoolYear',
    validator: {
      validate: isSchoolYear,
      defaultMessage: () => 'schoolYear must be two years in a row, such as "2026-2027"',
    },
  });
}

/** Spaces around a typed name never make another name. Runs before the validators. */
export function Trimmed(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}
