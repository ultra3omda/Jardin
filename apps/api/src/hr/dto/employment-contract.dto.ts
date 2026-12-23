import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ContractStatus, ContractType } from '@prisma/client';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { IsCalendarDayOrTime } from '../../attendance/classroom/calendar-day';
import { PageDto, SearchPageQueryDto } from '../../student-health/shared/list-page';
import { MayBeLeftOut } from '../../student-health/shared/request-fields';

export class CreateEmploymentContractDto {
  @ApiProperty({ description: 'Employee user id (TEACHER or STAFF)' })
  @IsString()
  userId!: string;

  @ApiProperty({ enum: ContractType })
  @IsEnum(ContractType)
  type!: ContractType;

  @ApiProperty({ example: '2026-09-01' })
  @IsCalendarDayOrTime()
  startDate!: string;

  @ApiPropertyOptional({ example: '2027-08-31' })
  @IsOptional()
  @IsCalendarDayOrTime()
  endDate?: string | null;

  @ApiProperty({ example: 2200.5, description: 'Base salary (TND, up to 3 decimals)' })
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(9_999_999)
  baseSalary!: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 80 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(80)
  weeklyHours?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

/** A field that is left out stays as it is; null empties the end, the hours and the notes. */
export class UpdateEmploymentContractDto {
  @ApiPropertyOptional({ enum: ContractType })
  @MayBeLeftOut()
  @IsEnum(ContractType)
  type?: ContractType;

  @ApiPropertyOptional({ enum: ContractStatus })
  @MayBeLeftOut()
  @IsEnum(ContractStatus)
  status?: ContractStatus;

  @ApiPropertyOptional({ example: '2026-09-01' })
  @MayBeLeftOut()
  @IsCalendarDayOrTime()
  startDate?: string;

  @ApiPropertyOptional({ example: '2027-08-31', nullable: true })
  @IsOptional()
  @IsCalendarDayOrTime()
  endDate?: string | null;

  @ApiPropertyOptional({ example: 2400 })
  @MayBeLeftOut()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  @Max(9_999_999)
  baseSalary?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 80, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(80)
  weeklyHours?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class ListContractsQueryDto extends SearchPageQueryDto {
  @ApiPropertyOptional({ description: 'Filter by employee user id' })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({ enum: ContractStatus })
  @IsOptional()
  @IsEnum(ContractStatus)
  status?: ContractStatus;
}

export class EmploymentContractResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() userId!: string;
  @ApiProperty() employeeName!: string;
  @ApiProperty({ description: 'False once the employee has left the school' })
  employeeActive!: boolean;
  @ApiProperty({ enum: ContractType }) type!: ContractType;
  @ApiProperty({ enum: ContractStatus }) status!: ContractStatus;
  @ApiProperty({ description: 'Midnight in UTC of the day at the school' }) startDate!: string;
  @ApiPropertyOptional() endDate?: string | null;
  @ApiProperty({ description: 'Decimal string (TND)' }) baseSalary!: string;
  @ApiProperty() currency!: string;
  @ApiPropertyOptional() weeklyHours?: number | null;
  @ApiPropertyOptional({ description: 'For the direction only' }) notes?: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListContractsResponseDto extends PageDto {
  @ApiProperty({ type: [EmploymentContractResponseDto] })
  items!: EmploymentContractResponseDto[];
}
