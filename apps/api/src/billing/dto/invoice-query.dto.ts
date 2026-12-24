import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { IsCalendarDay } from '../../attendance/classroom/calendar-day';

/** The states a list can be narrowed to: those that an invoice shows. */
export enum InvoiceFilter {
  /** Nothing received, and not late. */
  PENDING = 'PENDING',
  /** Partly paid, late or not. */
  PARTIAL = 'PARTIAL',
  PAID = 'PAID',
  /** Late, partly paid or not. */
  OVERDUE = 'OVERDUE',
  CANCELLED = 'CANCELLED',
  /** Whatever still has something to pay. */
  UNPAID = 'UNPAID',
}

export class InvoiceQueryDto {
  @ApiPropertyOptional({ enum: InvoiceFilter })
  @IsOptional()
  @IsEnum(InvoiceFilter)
  status?: InvoiceFilter;

  @ApiPropertyOptional({ description: 'Words of the name of a pupil, or the number of an invoice' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  studentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  classId?: string;

  @ApiPropertyOptional({ example: '2026-10-01', description: 'Due on that day or later' })
  @IsOptional()
  @IsCalendarDay()
  from?: string;

  @ApiPropertyOptional({ example: '2026-10-31', description: 'Due on that day or earlier' })
  @IsOptional()
  @IsCalendarDay()
  to?: string;

  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number;

  @ApiPropertyOptional({ example: 20, default: 20, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  pageSize?: number;
}
