import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DisciplineSeverity, IncidentStatus } from '@prisma/client';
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

import { IsCalendarDayOrTime } from '../../attendance/classroom/calendar-day';
import { IsNotBlank } from '../../attendance/classroom/not-blank';

/** Phones already installed ask for no page and read only the first: it must be a long one. */
const MAX_PAGE_SIZE = 500;

export class CreateDisciplineIncidentDto {
  @ApiProperty() @IsString() @MinLength(1) studentId!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() classId?: string;
  @ApiProperty({ enum: DisciplineSeverity }) @IsEnum(DisciplineSeverity) type!: DisciplineSeverity;

  @ApiProperty({ example: '2026-05-30', description: 'A day: the time sent with it is ignored' })
  @IsCalendarDayOrTime()
  occurredAt!: string;

  @ApiProperty()
  @IsString()
  @IsNotBlank("Écrivez ce qui s'est passé.")
  @MaxLength(5000)
  description!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) sanction?: string | null;
}

export class UpdateDisciplineIncidentDto {
  @ApiPropertyOptional({ enum: DisciplineSeverity })
  @IsOptional()
  @IsEnum(DisciplineSeverity)
  type?: DisciplineSeverity;

  @ApiPropertyOptional({ example: '2026-05-30' })
  @IsOptional()
  @IsCalendarDayOrTime()
  occurredAt?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotBlank("Écrivez ce qui s'est passé.")
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ description: 'Left out, it stays; null or an empty text removes it' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  sanction?: string | null;
}

export class ResolveDisciplineIncidentDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(5000) resolutionNote?: string;
}

export class ListDisciplineQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() studentId?: string;

  @ApiPropertyOptional({ enum: IncidentStatus })
  @IsOptional()
  @IsEnum(IncidentStatus)
  status?: IncidentStatus;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: MAX_PAGE_SIZE, maximum: MAX_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize: number = MAX_PAGE_SIZE;
}

export class DisciplineIncidentResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiPropertyOptional() classId?: string | null;
  @ApiProperty({ enum: DisciplineSeverity }) type!: DisciplineSeverity;
  @ApiProperty() occurredAt!: string;
  @ApiProperty() description!: string;
  @ApiPropertyOptional() sanction?: string | null;
  @ApiProperty({ enum: IncidentStatus }) status!: IncidentStatus;
  @ApiPropertyOptional() resolutionNote?: string | null;
  @ApiPropertyOptional() resolvedAt?: string | null;
  @ApiProperty() reportedById!: string;
  @ApiPropertyOptional() resolvedById?: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListDisciplineResponseDto {
  @ApiProperty({ type: [DisciplineIncidentResponseDto] }) items!: DisciplineIncidentResponseDto[];
  @ApiProperty() total!: number;
  @ApiProperty({ description: 'Whatever the status asked for' }) openCount!: number;
  @ApiProperty({ description: 'Whatever the status asked for' }) resolvedCount!: number;
}
