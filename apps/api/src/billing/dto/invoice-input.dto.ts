import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { IsCalendarDayOrTime } from '../../attendance/classroom/calendar-day';
import { IsNotBlank } from '../../attendance/classroom/not-blank';
import { IsAmount } from '../../common/validation/is-amount';
import { TrimmedOrNull } from '../../common/validation/trimmed-or-null';
import { MayBeLeftOut } from '../../student-health/shared/request-fields';

const SCHOOL_CURRENCY = 'TND';
const HIGHEST_QUANTITY = 9_999;
const MOST_LINES = 100;

export class CreateInvoiceItemDto {
  @ApiProperty({ example: 'Frais de scolarité T1' })
  @IsString()
  @IsNotBlank("Chaque ligne de la facture a besoin d'un libellé.")
  @MaxLength(200)
  label!: string;

  @ApiProperty({ example: 1, minimum: 1, maximum: HIGHEST_QUANTITY })
  @IsInt()
  @Min(1)
  @Max(HIGHEST_QUANTITY)
  quantity!: number;

  @ApiProperty({ example: 350.5, description: 'To the millime' })
  @IsAmount()
  unitPrice!: number;
}

export class CreateInvoiceDto {
  @ApiPropertyOptional({ description: 'Student linked to this invoice' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  studentId?: string;

  @ApiProperty({ example: 'Facture T1 2025-2026' })
  @IsString()
  @IsNotBlank("La facture a besoin d'un titre.")
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({
    enum: [SCHOOL_CURRENCY],
    deprecated: true,
    description: 'Schools bill in dinars. Still read for the apps that name it',
  })
  @IsOptional()
  @IsIn([SCHOOL_CURRENCY])
  currency?: string;

  @ApiProperty({ example: '2025-10-31', description: 'A day; a time is left out' })
  @IsCalendarDayOrTime()
  dueDate!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;

  @ApiProperty({ type: [CreateInvoiceItemDto] })
  @IsArray()
  @ArrayMaxSize(MOST_LINES)
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceItemDto)
  items!: CreateInvoiceItemDto[];
}

/**
 * Its state comes from its payments, and its amount from its lines: neither is
 * written by hand. An amount is corrected by cancelling and creating again.
 */
export class UpdateInvoiceDto {
  @ApiPropertyOptional({ example: '2025-11-30' })
  @MayBeLeftOut()
  @IsCalendarDayOrTime()
  dueDate?: string;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'Empty to remove them' })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}
