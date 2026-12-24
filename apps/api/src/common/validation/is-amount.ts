import { ValidateBy } from 'class-validator';

/** Dinars are counted in thousandths. */
export const MILLIMES = 3;
/** What the columns of amounts can hold: ten figures, three of them after the point. */
export const HIGHEST_AMOUNT = 9_999_999.999;

function isAmount(value: unknown, lowest: number): boolean {
  if (typeof value !== 'number' || !(value >= lowest && value <= HIGHEST_AMOUNT)) return false;
  // `maxDecimalPlaces` of class-validator fails on 1e-7, which has no point in it.
  return Number(value.toFixed(MILLIMES)) === value;
}

/**
 * Money, to the millime: a fourth decimal is refused rather than rounded in
 * silence. A till may be empty; nobody pays or bills nothing.
 */
export function IsAmount({ orZero = false } = {}): PropertyDecorator {
  const lowest = orZero ? 0 : 10 ** -MILLIMES;
  return ValidateBy({
    name: 'isAmount',
    validator: {
      validate: (value: unknown) => isAmount(value, lowest),
      defaultMessage: () =>
        `$property must be an amount between ${lowest} and ${HIGHEST_AMOUNT}, with ${MILLIMES} decimals at most`,
    },
  });
}
