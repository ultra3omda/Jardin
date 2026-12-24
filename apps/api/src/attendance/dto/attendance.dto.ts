import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { AttendanceStatus } from '@prisma/client';

import { IsCalendarDay } from '../classroom/calendar-day';

/** Far above any class: only protects the API from an absurd volume. */
const MAX_PUPILS_PER_SHEET = 500;

/** About a month of school days for two children. */
const DEFAULT_HISTORY_PAGE_SIZE = 60;
const MAX_HISTORY_PAGE_SIZE = 200;

export class AttendanceDayQueryDto {
  @ApiProperty() @IsString() @IsNotEmpty() classId!: string;
  @ApiProperty({ description: 'YYYY-MM-DD' }) @IsCalendarDay() date!: string;
}

export class AttendanceHistoryQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: DEFAULT_HISTORY_PAGE_SIZE, maximum: MAX_HISTORY_PAGE_SIZE })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(MAX_HISTORY_PAGE_SIZE)
  pageSize: number = DEFAULT_HISTORY_PAGE_SIZE;
}

export class AttendanceEntryDto {
  @ApiProperty() @IsString() studentId!: string;
  @ApiProperty({ enum: AttendanceStatus }) @IsEnum(AttendanceStatus) status!: AttendanceStatus;
  @ApiPropertyOptional({ nullable: true, description: 'Left out: the stored note is kept. null: it is removed.' })
  @IsOptional() @IsString() @MaxLength(500) notes?: string | null;
}

export class BulkAttendanceDto {
  @ApiProperty() @IsString() @IsNotEmpty() classId!: string;
  @ApiProperty({ description: 'YYYY-MM-DD' }) @IsCalendarDay() date!: string;
  @ApiProperty({ type: [AttendanceEntryDto] })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAX_PUPILS_PER_SHEET)
  @ArrayUnique((entry: AttendanceEntryDto) => entry.studentId, { message: 'Un élève figure deux fois dans la liste.' })
  @ValidateNested({ each: true }) @Type(() => AttendanceEntryDto)
  entries!: AttendanceEntryDto[];
}

export class UpdateAttendanceDto {
  @ApiPropertyOptional({ enum: AttendanceStatus }) @IsOptional() @IsEnum(AttendanceStatus) status?: AttendanceStatus;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() @MaxLength(500) notes?: string | null;
}

export class AttendanceResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiPropertyOptional({ nullable: true }) classId!: string | null;
  @ApiProperty() date!: string;
  @ApiProperty({ enum: AttendanceStatus }) status!: AttendanceStatus;
  @ApiPropertyOptional({ nullable: true }) notes!: string | null;
  @ApiProperty() recordedById!: string;
}

export class ListAttendanceResponseDto {
  @ApiProperty({ type: [AttendanceResponseDto] }) items!: AttendanceResponseDto[];
  @ApiProperty() total!: number;
}

export class RecordedInDto {
  @ApiProperty() classId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() schoolYear!: string;
}

export class AttendanceSheetLineDto {
  @ApiProperty() studentId!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiPropertyOptional({ enum: AttendanceStatus, nullable: true, description: 'null: not recorded yet' })
  status!: AttendanceStatus | null;
  @ApiPropertyOptional({ nullable: true }) notes!: string | null;
  @ApiPropertyOptional({ type: RecordedInDto, nullable: true, description: 'The other class this pupil was recorded in that day: the line is then corrected there, not here' })
  recordedIn!: RecordedInDto | null;
}

export class LastSavedDto {
  @ApiProperty() at!: string;
  @ApiProperty({ description: 'First and last name' }) by!: string;
}

export class AttendanceSheetDto {
  @ApiProperty() classId!: string;
  @ApiProperty() className!: string;
  @ApiProperty() date!: string;
  @ApiPropertyOptional({ type: LastSavedDto, nullable: true, description: 'Last change of the sheet; null: never saved' })
  lastSaved!: LastSavedDto | null;
  @ApiProperty({ type: [AttendanceSheetLineDto] }) lines!: AttendanceSheetLineDto[];
}

/** Read-only attendance record for a parent's child (with the child's name). */
export class MyChildAttendanceDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiProperty() date!: string;
  @ApiProperty({ enum: AttendanceStatus }) status!: AttendanceStatus;
  @ApiPropertyOptional({ nullable: true }) notes!: string | null;
}

export class MyChildrenAttendanceResponseDto {
  @ApiProperty({ type: [MyChildAttendanceDto] }) items!: MyChildAttendanceDto[];
  @ApiProperty({ description: 'All the recorded days of these children, whatever the page' }) total!: number;
}
