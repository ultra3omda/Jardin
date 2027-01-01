import { compactNumber } from '@ecole-saas/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, ValidateBy } from 'class-validator';

import { TrimmedOrNull } from '../../common/validation/trimmed-or-null';

/**
 * A number given by an administration or a bank, kept without the spaces it is read with. One
 * that is emptied is none.
 */
export function IsLegalNumber(
  isOne: (text: string) => boolean,
  message: string,
): PropertyDecorator {
  return applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? compactNumber(value) || null : value,
    ),
    ValidateBy({
      name: 'isLegalNumber',
      validator: {
        validate: (value: unknown) => typeof value === 'string' && isOne(value),
        defaultMessage: () => message,
      },
    }),
  );
}

/** A text of the legal files: one that is emptied is none. */
export function LegalText(longest: number): PropertyDecorator {
  return applyDecorators(
    ApiPropertyOptional({ type: String, nullable: true, maxLength: longest }),
    TrimmedOrNull(),
    IsOptional(),
    IsString(),
    MaxLength(longest),
  );
}
