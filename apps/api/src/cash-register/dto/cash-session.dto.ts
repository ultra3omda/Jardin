import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CashMovementKind, CashSessionStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

import { IsNotBlank } from '../../attendance/classroom/not-blank';
import { IsAmount } from '../../common/validation/is-amount';
import { TrimmedOrNull } from '../../common/validation/trimmed-or-null';
import { PageDto } from '../../student-health/shared/list-page';

const LONGEST_NOTE = 500;

export class OpenSessionDto {
  @ApiProperty({ example: 100, description: 'What is in the till, to the millime' })
  @IsAmount({ orZero: true })
  openingFloat!: number;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: LONGEST_NOTE })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(LONGEST_NOTE)
  notes?: string | null;
}

export class CloseSessionDto {
  @ApiProperty({ example: 599.5, description: 'What was counted, to the millime' })
  @IsAmount({ orZero: true })
  countedAmount!: number;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: LONGEST_NOTE,
    description: 'Needed when the count is not the amount expected. Added to the opening note',
  })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(LONGEST_NOTE)
  notes?: string | null;
}

export class AddMovementDto {
  @ApiProperty({ enum: CashMovementKind })
  @IsEnum(CashMovementKind)
  kind!: CashMovementKind;

  @ApiProperty({ example: 12.5 })
  @IsAmount()
  amount!: number;

  @ApiProperty({ maxLength: 160 })
  @IsString()
  @IsNotBlank("Dites à quoi correspond ce mouvement d'argent.")
  @MaxLength(160)
  label!: string;
}

export class CashMovementDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: CashMovementKind }) kind!: CashMovementKind;
  @ApiProperty() amount!: number;
  @ApiProperty() label!: string;
  @ApiProperty() createdAt!: Date;
  @ApiProperty({ type: String, nullable: true }) createdByName!: string | null;
  @ApiProperty({ type: String, nullable: true }) paymentId!: string | null;
  @ApiProperty({ type: String, nullable: true }) expenseId!: string | null;
}

class CashSessionDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: CashSessionStatus }) status!: CashSessionStatus;
  @ApiProperty() openedAt!: Date;
  @ApiProperty({ type: String, nullable: true }) openedByName!: string | null;
  @ApiProperty() openingFloat!: number;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
}

export class OpenTillDto extends CashSessionDto {
  @ApiProperty() totalIncome!: number;
  @ApiProperty() totalExpense!: number;
  @ApiProperty({ description: 'What the till should hold now' }) liveExpected!: number;
  @ApiProperty({ type: [CashMovementDto], description: 'Latest first' })
  movements!: CashMovementDto[];
}

/** The amounts are null on a till closed before they were kept. */
export class ClosureDto extends CashSessionDto {
  @ApiProperty({ type: Date, nullable: true }) closedAt!: Date | null;
  @ApiProperty({ type: String, nullable: true }) closedByName!: string | null;
  @ApiProperty({ type: Number, nullable: true }) expectedAmount!: number | null;
  @ApiProperty({ type: Number, nullable: true }) countedAmount!: number | null;
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Counted less expected: below zero, money is missing',
  })
  variance!: number | null;
}

export class ClosurePageDto extends PageDto {
  @ApiProperty({ type: [ClosureDto] }) items!: ClosureDto[];
}

export class ClosureDetailDto extends ClosureDto {
  @ApiProperty() totalIncome!: number;
  @ApiProperty() totalExpense!: number;
  @ApiProperty({ type: [CashMovementDto], description: 'Latest first' })
  movements!: CashMovementDto[];
}
