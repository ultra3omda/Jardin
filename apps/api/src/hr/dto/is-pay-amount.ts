import { applyDecorators } from '@nestjs/common';
import { Transform, type TransformFnParams } from 'class-transformer';
import { ValidateBy } from 'class-validator';

const HIGHEST_AMOUNT = 9_999_999;
/** Dinars are counted in thousandths. */
const MILLIMES = 3;

const isPayAmount = (value: unknown): boolean =>
  typeof value === 'number' &&
  value >= 0 &&
  value <= HIGHEST_AMOUNT &&
  // `maxDecimalPlaces` of class-validator fails on 1e-7, which has no point in it.
  Number(value.toFixed(MILLIMES)) === value;

/**
 * A salary, or a line of a payslip, in dinars. It is read as it was sent: the validation pipe
 * converts values to the declared type, and an empty text would be a salary of zero.
 */
export function IsPayAmount(): PropertyDecorator {
  return applyDecorators(
    Transform(({ obj, key }: TransformFnParams): unknown => (obj as Record<string, unknown>)[key]),
    ValidateBy({
      name: 'isPayAmount',
      validator: {
        validate: isPayAmount,
        defaultMessage: () =>
          `$property must be a number from 0 to ${HIGHEST_AMOUNT}, with at most ${MILLIMES} decimals`,
      },
    }),
  );
}
