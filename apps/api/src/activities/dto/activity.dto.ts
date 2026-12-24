import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ActivityCategory } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsISO8601, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

import { IsCalendarDay } from '../../attendance/classroom/calendar-day';

const MAX_PAGE_SIZE = 200;

export class ListActivitiesQueryDto {
  @ApiPropertyOptional({ description: 'Part of the name' })
  @IsOptional() @IsString() @MaxLength(160) search?: string;
  @ApiPropertyOptional({ default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page: number = 1;
  @ApiPropertyOptional({ default: MAX_PAGE_SIZE, maximum: MAX_PAGE_SIZE })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(MAX_PAGE_SIZE)
  pageSize: number = MAX_PAGE_SIZE;
}

export class CreateActivityDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(160) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) description?: string | null;
  @ApiPropertyOptional({ enum: ActivityCategory }) @IsOptional() @IsEnum(ActivityCategory) category?: ActivityCategory;
  @ApiPropertyOptional() @IsOptional() @IsISO8601() scheduledAt?: string | null;
  @ApiPropertyOptional({ minimum: 1, maximum: 1440 }) @IsOptional() @IsInt() @Min(1) @Max(1440) durationMin?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(160) location?: string | null;
  @ApiPropertyOptional({ description: 'Enseignant/animateur responsable (userId), ou null pour aucun.' })
  @IsOptional() @IsString() @MaxLength(40) responsibleUserId?: string | null;
  @ApiPropertyOptional({ description: 'Classe rattachée — participants = présents du jour.' })
  @IsOptional() @IsString() @MaxLength(40) classId?: string | null;
}

export class UpdateActivityDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) @MaxLength(160) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) description?: string | null;
  @ApiPropertyOptional({ enum: ActivityCategory }) @IsOptional() @IsEnum(ActivityCategory) category?: ActivityCategory;
  @ApiPropertyOptional() @IsOptional() @IsISO8601() scheduledAt?: string | null;
  @ApiPropertyOptional({ minimum: 1, maximum: 1440 }) @IsOptional() @IsInt() @Min(1) @Max(1440) durationMin?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(160) location?: string | null;
  @ApiPropertyOptional({ description: 'Enseignant/animateur responsable (userId), ou null pour aucun.' })
  @IsOptional() @IsString() @MaxLength(40) responsibleUserId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) classId?: string | null;
}

export class AddParticipationDto {
  @ApiProperty() @IsString() @MinLength(1) studentId!: string;
}

export class ParticipationResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
}

export class FillFromAttendanceQueryDto {
  @ApiPropertyOptional({ example: '2026-10-14', description: 'Today at the school by default' })
  @IsOptional() @IsCalendarDay() date?: string;
}

export class FillParticipationsResponseDto {
  @ApiProperty({ type: [ParticipationResponseDto] }) items!: ParticipationResponseDto[];
  @ApiProperty() total!: number;
  @ApiProperty({ description: 'Marked present on the roll call' }) present!: number;
  @ApiProperty({ description: 'Marked late: they came, so they take part' }) late!: number;
  @ApiProperty({ description: 'Those who were not taking part yet' }) added!: number;
}

export class ActivityReportSummaryDto {
  @ApiProperty() title!: string;
  @ApiProperty() summary!: string;
  @ApiProperty({ type: [String] }) photoUrls!: string[];
  @ApiProperty() visibleToParent!: boolean;
  @ApiProperty() generatedAt!: string;
}

export class ActivityResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional() description?: string | null;
  @ApiProperty({ enum: ActivityCategory }) category!: ActivityCategory;
  @ApiPropertyOptional() scheduledAt?: string | null;
  @ApiPropertyOptional() durationMin?: number | null;
  @ApiPropertyOptional() location?: string | null;
  @ApiPropertyOptional() responsibleUserId?: string | null;
  @ApiPropertyOptional() responsibleName?: string | null;
  @ApiPropertyOptional() classId?: string | null;
  @ApiPropertyOptional() className?: string | null;
  @ApiProperty() participantCount!: number;
  @ApiPropertyOptional({
    type: ActivityReportSummaryDto,
    nullable: true,
    description: 'For a parent: only once shown to them, and if one of their children took part',
  })
  report!: ActivityReportSummaryDto | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListActivitiesResponseDto {
  @ApiProperty({ type: [ActivityResponseDto] }) items!: ActivityResponseDto[];
  @ApiProperty() total!: number;
}
