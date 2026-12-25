import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsMilitaryTime,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';
import { IsSchoolYear, Trimmed } from './class-fields';

/**
 * V4 — Class / ClassTeacher / TimeSlot DTOs.
 */

export class CreateClassDto {
  @ApiProperty({ example: 'CP-A' })
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name!: string;

  @ApiProperty({ example: 'CP' })
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  level!: string;

  @ApiProperty({ example: '2026-2027' })
  @IsSchoolYear()
  schoolYear!: string;
}

export class UpdateClassDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(30)
  level?: string;

  @ApiPropertyOptional({
    example: '2026-2027',
    description: '409 CLASS_YEAR_LOCKED once the class has an evaluation or an attendance',
  })
  @IsOptional()
  @IsSchoolYear()
  schoolYear?: string;
}

export class AssignTeacherDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  teacherUserId!: string;

  @ApiPropertyOptional({
    example: 'Mathématiques',
    description: 'Left out, the teacher is in charge of the whole group',
  })
  @IsOptional()
  @Trimmed()
  @IsString()
  @MaxLength(80)
  subject?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsJsonBoolean()
  isMainTeacher?: boolean;
}

export class CreateTimeSlotDto {
  @ApiProperty({ minimum: 1, maximum: 7, description: '1=Lundi, 7=Dimanche (ISO-8601)' })
  @IsInt()
  @Min(1)
  @Max(7)
  dayOfWeek!: number;

  @ApiProperty({ example: '08:00' })
  @IsMilitaryTime()
  periodStart!: string;

  @ApiProperty({ example: '09:00' })
  @IsMilitaryTime()
  periodEnd!: string;

  @ApiProperty({ example: 'Mathématiques' })
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  subject!: string;

  @ApiPropertyOptional({ description: 'Optional: leave null for unassigned slots' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  teacherUserId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trimmed()
  @IsString()
  @MaxLength(50)
  room?: string;

  @ApiPropertyOptional({ default: false, description: 'Share a room already used at that time' })
  @IsOptional()
  @IsJsonBoolean()
  allowRoomConflict?: boolean;
}

export class UpdateTimeSlotDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(7)
  dayOfWeek?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMilitaryTime()
  periodStart?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsMilitaryTime()
  periodEnd?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Trimmed()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  subject?: string;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'null to unassign' })
  @IsOptional()
  @IsString()
  teacherUserId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'null for no room' })
  @IsOptional()
  @Trimmed()
  @IsString()
  @MaxLength(50)
  room?: string | null;

  @ApiPropertyOptional({ default: false, description: 'Share a room already used at that time' })
  @IsOptional()
  @IsJsonBoolean()
  allowRoomConflict?: boolean;
}

export class TeacherSummary {
  @ApiProperty() id!: string;
  @ApiPropertyOptional({ description: 'Not given to parents' }) email?: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty({ description: 'false: the account is closed. Only the direction still sees it' })
  isActive!: boolean;
}

export class ClassTeacherResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() classId!: string;
  @ApiProperty() teacherUserId!: string;
  @ApiProperty() subject!: string;
  @ApiProperty() isMainTeacher!: boolean;
  @ApiProperty() createdAt!: Date;
  @ApiPropertyOptional({ type: TeacherSummary }) teacher?: TeacherSummary;
}

export class TimeSlotResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() classId!: string;
  @ApiProperty() dayOfWeek!: number;
  @ApiProperty() periodStart!: string;
  @ApiProperty() periodEnd!: string;
  @ApiProperty() subject!: string;
  @ApiPropertyOptional() teacherUserId?: string | null;
  @ApiPropertyOptional() room?: string | null;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
  @ApiPropertyOptional({ type: TeacherSummary, nullable: true }) teacher?: TeacherSummary | null;
}

export class ClassResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() level!: string;
  @ApiProperty() schoolYear!: string;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
  @ApiPropertyOptional({ description: 'Pupils of today: neither gone nor archived' })
  studentCount?: number;
  @ApiPropertyOptional({
    description: 'Lessons whose teacher has a closed account: in the list of the direction only',
  })
  lessonsToReassign?: number;
  @ApiPropertyOptional({ type: [ClassTeacherResponseDto] })
  teachers?: ClassTeacherResponseDto[];
  @ApiPropertyOptional({ type: [TimeSlotResponseDto] })
  timeSlots?: TimeSlotResponseDto[];
}

export class ListClassesResponseDto {
  @ApiProperty({ type: [ClassResponseDto] })
  items!: ClassResponseDto[];
  @ApiProperty()
  total!: number;
}

/** A single timetable slot enriched with its class name (teacher's own EDT). */
export class MyScheduleSlotDto {
  @ApiProperty() id!: string;
  @ApiProperty() classId!: string;
  @ApiProperty() className!: string;
  @ApiProperty() dayOfWeek!: number;
  @ApiProperty() periodStart!: string;
  @ApiProperty() periodEnd!: string;
  @ApiProperty() subject!: string;
  @ApiPropertyOptional() room?: string | null;
}

export class MyScheduleResponseDto {
  @ApiProperty({ example: '2026-2027' })
  schoolYear!: string;
  @ApiProperty({ type: [MyScheduleSlotDto] })
  items!: MyScheduleSlotDto[];
  @ApiProperty()
  total!: number;
}
