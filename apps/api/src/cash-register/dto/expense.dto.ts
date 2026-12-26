import { PAYMENT_METHODS, type PaymentMethod } from '@ecole-saas/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

import { IsCalendarDay, IsCalendarDayOrTime } from '../../attendance/classroom/calendar-day';
import { IsNotBlank } from '../../attendance/classroom/not-blank';
import { IsAmount } from '../../common/validation/is-amount';
import { TrimmedOrNull } from '../../common/validation/trimmed-or-null';
import { PageDto, PageQueryDto } from '../../student-health/shared/list-page';
import { MayBeLeftOut } from '../../student-health/shared/request-fields';

const NO_CATEGORY = "Dites de quelle dépense il s'agit.";

class ExpenseDetailsDto {
  @ApiPropertyOptional({ type: String, nullable: true, description: 'Empty for no supplier' })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  supplierId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 100 })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  reference?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 1000 })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class CreateExpenseDto extends ExpenseDetailsDto {
  @ApiProperty({ example: 'Fournitures', maxLength: 120 })
  @IsString()
  @IsNotBlank(NO_CATEGORY)
  @MaxLength(120)
  category!: string;

  @ApiProperty({ example: 250.5 })
  @IsAmount()
  amount!: number;

  @ApiProperty({ example: '2026-10-05', description: 'A day; a time is left out' })
  @IsCalendarDayOrTime()
  paidAt!: string;

  @ApiProperty({
    enum: PAYMENT_METHODS,
    description: 'Cash comes out of the open till, unless it was paid before that till opened',
  })
  @IsIn(PAYMENT_METHODS)
  method!: PaymentMethod;
}

/**
 * The amount and the method stay as they were: the till was counted with them.
 * To correct them, the expense is deleted and written again.
 */
export class UpdateExpenseDto extends ExpenseDetailsDto {
  @ApiPropertyOptional({ maxLength: 120 })
  @MayBeLeftOut()
  @IsString()
  @IsNotBlank(NO_CATEGORY)
  @MaxLength(120)
  category?: string;

  @ApiPropertyOptional({ example: '2026-10-05' })
  @MayBeLeftOut()
  @IsCalendarDayOrTime()
  paidAt?: string;
}

export class ExpenseQueryDto extends PageQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) category?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() supplierId?: string;
  @ApiPropertyOptional({ example: '2026-10-01' }) @IsOptional() @IsCalendarDay() from?: string;
  @ApiPropertyOptional({ example: '2026-10-31' }) @IsOptional() @IsCalendarDay() to?: string;
}

export class ExpenseDto {
  @ApiProperty() id!: string;
  @ApiProperty() category!: string;
  @ApiProperty() amount!: number;
  @ApiProperty({ description: 'The day it was paid' }) paidAt!: Date;
  @ApiProperty({ description: 'One of the methods, or what an older version wrote' })
  method!: string;
  @ApiProperty({ type: String, nullable: true }) reference!: string | null;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ type: String, nullable: true }) supplierId!: string | null;
  @ApiProperty({ type: String, nullable: true }) supplierName!: string | null;
  @ApiProperty({ description: 'The supplier is no longer in the list, but keeps its name here' })
  isSupplierDeleted!: boolean;
  @ApiProperty({ type: String, nullable: true }) recordedByName!: string | null;
  @ApiProperty({
    description:
      'It came out of a till. False for cash spent while none was open, or before that of today was',
  })
  isInTill!: boolean;
  @ApiProperty({
    description:
      'That till was closed since. Deleted, the expense gives its cash to the one that is open',
  })
  isTillClosed!: boolean;
}

export class ExpensePageDto extends PageDto {
  @ApiProperty({ type: [ExpenseDto] }) items!: ExpenseDto[];
  @ApiProperty({ description: 'Total over all the pages' }) totalAmount!: number;
}
