import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import { ValidateBy } from 'class-validator';

/** What a column of amounts can hold: ten figures, three of them after the point. */
export const HIGHEST_AMOUNT = 9_999_999.999;
const DECIMALS = 3;

const isAmount = (value: unknown): boolean =>
  typeof value === 'number' &&
  value >= 0 &&
  value <= HIGHEST_AMOUNT &&
  Number(value.toFixed(DECIMALS)) === value;

/**
 * An amount in dinars, to the millime; zero is one, for a scholarship. The value is
 * read as it was sent: the pipe would turn an empty text into zero.
 */
export function IsFeeAmount(): PropertyDecorator {
  return applyDecorators(
    Transform(({ obj, key }: TransformFnParams): unknown => (obj as Record<string, unknown>)[key]),
    ValidateBy({
      name: 'isFeeAmount',
      validator: {
        validate: isAmount,
        defaultMessage: () =>
          `$property must be an amount from 0 to ${HIGHEST_AMOUNT}, with at most ${DECIMALS} decimals`,
      },
    }),
  );
}

/** A pupil, as a list of names shows them. */
export class FeePupilDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) className!: string | null;
}
