import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { LeaveType } from '@prisma/client';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import { IsCalendarDayOrTime } from '../../attendance/classroom/calendar-day';
import { PageDto, SearchPageQueryDto } from '../../student-health/shared/list-page';

/** A cancelled leave was accepted, then taken back by the direction. */
export const LEAVE_STATES = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'] as const;
export type LeaveState = (typeof LEAVE_STATES)[number];

const LEAVE_ANSWERS = ['APPROVED', 'REJECTED'] as const;

export class CreateLeaveRequestDto {
  @ApiPropertyOptional({
    description:
      'Employee id, for the direction to file for somebody else. Defaults to the caller.',
  })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiProperty({ enum: LeaveType })
  @IsEnum(LeaveType)
  type!: LeaveType;

  @ApiProperty({ example: '2026-07-01' })
  @IsCalendarDayOrTime()
  startDate!: string;

  @ApiProperty({ example: '2026-07-10', description: 'The last day of the leave' })
  @IsCalendarDayOrTime()
  endDate!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}

export class ReviewLeaveRequestDto {
  @ApiProperty({ enum: LEAVE_ANSWERS })
  @IsIn(LEAVE_ANSWERS)
  status!: (typeof LEAVE_ANSWERS)[number];

  @ApiPropertyOptional({ description: 'Needed to refuse: the employee reads it' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reviewNote?: string;
}

export class ListLeavesQueryDto extends SearchPageQueryDto {
  @ApiPropertyOptional({ description: 'Filter by employee id (admins only)' })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({ enum: LEAVE_STATES })
  @IsOptional()
  @IsIn(LEAVE_STATES)
  status?: LeaveState;
}

export class LeaveBalanceQueryDto {
  @ApiPropertyOptional({ description: 'Employee id (admins only); defaults to the caller' })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({ minimum: 2000, maximum: 2100, description: 'Calendar year' })
  @IsOptional()
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;
}

export class LeaveRequestResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() userId!: string;
  @ApiProperty() employeeName!: string;
  @ApiProperty({ description: 'False once the employee has left the school' })
  employeeActive!: boolean;
  @ApiProperty({
    description: 'False for somebody who never opens Klasso: nothing is told to them',
  })
  employeeHasAccess!: boolean;
  @ApiProperty({ enum: LeaveType }) type!: LeaveType;
  @ApiProperty({ enum: LEAVE_STATES }) status!: LeaveState;
  @ApiProperty() startDate!: string;
  @ApiProperty() endDate!: string;
  @ApiProperty() days!: number;
  @ApiPropertyOptional() reason?: string | null;
  @ApiPropertyOptional() reviewNote?: string | null;
  @ApiPropertyOptional() reviewedById?: string | null;
  @ApiPropertyOptional() reviewedAt?: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListLeavesResponseDto extends PageDto {
  @ApiProperty({ type: [LeaveRequestResponseDto] }) items!: LeaveRequestResponseDto[];
}

export class LeaveBalanceResponseDto {
  @ApiProperty() userId!: string;
  @ApiProperty() year!: number;
  @ApiProperty({ description: 'Annual paid-leave allowance (days)' }) allowanceDays!: number;
  @ApiProperty({ description: 'Approved paid-leave days taken this year' }) takenDays!: number;
  @ApiProperty({ description: 'Remaining paid-leave days' }) remainingDays!: number;
}
