import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FeeCategory, FeeRecurrence } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { IsSchoolYear, Trimmed } from '../../../classes/dto/class-fields';
import { IsAmount } from '../../../common/validation/is-amount';
import { IsJsonBoolean } from '../../../common/validation/is-json-boolean';
import { MayBeLeftOut } from '../../../student-health/shared/request-fields';

const NAME_LENGTH = 120;
const LEVEL_LENGTH = 40;

export class CreateFeeTypeDto {
  @ApiProperty({ maxLength: NAME_LENGTH })
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(NAME_LENGTH)
  name!: string;

  @ApiProperty({ enum: FeeCategory }) @IsEnum(FeeCategory) category!: FeeCategory;

  @ApiProperty({
    description:
      'Per month or per quarter for a fee that comes back that often, else the whole fee',
  })
  @IsAmount({ orZero: true })
  defaultAmount!: number;

  @ApiProperty({ enum: FeeRecurrence }) @IsEnum(FeeRecurrence) recurrence!: FeeRecurrence;

  @ApiPropertyOptional({ description: 'The level it is meant for; everybody when absent' })
  @IsOptional()
  @Trimmed()
  @IsString()
  @MaxLength(LEVEL_LENGTH)
  level?: string;

  @ApiProperty({ example: '2026-2027' }) @IsSchoolYear() schoolYear!: string;
}

/** A new amount is for the pupils to whom the fee is given from now on. */
export class UpdateFeeTypeDto {
  @ApiPropertyOptional({ maxLength: NAME_LENGTH })
  @MayBeLeftOut()
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(NAME_LENGTH)
  name?: string;

  @ApiPropertyOptional() @MayBeLeftOut() @IsAmount({ orZero: true }) defaultAmount?: number;

  @ApiPropertyOptional({ description: 'An inactive fee is no longer given to anybody' })
  @MayBeLeftOut()
  @IsJsonBoolean()
  active?: boolean;
}

export const CANCEL_ASSIGNMENTS = 'cancel';

export class DeleteFeeTypeQueryDto {
  @ApiPropertyOptional({
    enum: [CANCEL_ASSIGNMENTS],
    description: 'Cancels what the pupils owe for it. Without this, a fee somebody owes is kept.',
  })
  @IsOptional()
  @IsIn([CANCEL_ASSIGNMENTS])
  assignments?: typeof CANCEL_ASSIGNMENTS;
}

export class FeeTypeDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: FeeCategory }) category!: FeeCategory;
  @ApiProperty() defaultAmount!: number;
  @ApiProperty({ enum: FeeRecurrence }) recurrence!: FeeRecurrence;
  @ApiProperty({ type: String, nullable: true }) level!: string | null;
  @ApiProperty() schoolYear!: string;
  @ApiProperty() active!: boolean;
  @ApiProperty({ description: 'Pupils it was given to' }) assignedCount!: number;
}
