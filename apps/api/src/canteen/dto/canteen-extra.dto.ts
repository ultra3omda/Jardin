import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ReservationStatus } from '@prisma/client';
import { IsArray, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';
import { IsCalendarDay, MayBeLeftOut } from '../../student-health/shared/request-fields';

export class CreateDishDto {
  @ApiProperty() @IsString() @MaxLength(120) name!: string;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ingredients?: string[];
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allergens?: string[];
}

export class UpdateDishDto {
  @ApiPropertyOptional() @MayBeLeftOut() @IsString() @MaxLength(120) name?: string;
  @ApiPropertyOptional() @MayBeLeftOut() @IsJsonBoolean() active?: boolean;
  @ApiPropertyOptional({ type: [String] })
  @MayBeLeftOut()
  @IsArray()
  @IsString({ each: true })
  ingredients?: string[];
  @ApiPropertyOptional({ type: [String] })
  @MayBeLeftOut()
  @IsArray()
  @IsString({ each: true })
  allergens?: string[];
}

export class ReserveDto {
  @ApiProperty() @IsString() studentId!: string;
  @ApiProperty({ example: '2026-05-30' }) @IsCalendarDay() date!: string;
}

export class ReserveClassDto {
  @ApiProperty() @IsString() classId!: string;
  @ApiProperty({ example: '2026-05-30' }) @IsCalendarDay() date!: string;
}

/** What booking a whole class did: the first three numbers add up to `total`. */
export class ReserveClassResponseDto {
  @ApiProperty({ description: 'Meals booked by this call' }) created!: number;
  @ApiProperty({ description: 'Pupils who already had a meal' }) alreadyReserved!: number;
  @ApiProperty({ description: 'Pupils whose meal is cancelled: left as it is' }) cancelled!: number;
  @ApiProperty({ description: 'Current pupils of the class' }) total!: number;
}

export class ListReservationsQueryDto {
  @ApiPropertyOptional({ example: '2026-05-30' }) @IsOptional() @IsCalendarDay() date?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() classId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() studentId?: string;
}

export class CanteenStatsQueryDto {
  @ApiProperty({ example: '2026-05-01' }) @IsCalendarDay() from!: string;
  @ApiProperty({ example: '2026-05-31' }) @IsCalendarDay() to!: string;
}

export class UpdateReservationDto {
  @ApiProperty({ enum: ReservationStatus }) @IsEnum(ReservationStatus) status!: ReservationStatus;
}
