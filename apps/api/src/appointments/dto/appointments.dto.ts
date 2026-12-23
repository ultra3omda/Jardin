import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AppointmentStatus, UserRole } from '@prisma/client';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import { PageDto, PageQueryDto } from '../../student-health/shared/list-page';
import { IsInstant } from '../../student-health/shared/request-fields';

export class CreateTypeDto {
  @ApiProperty() @IsString() @MaxLength(120) name!: string;
  @ApiProperty() @IsInt() @Min(5) @Max(240) durationMin!: number;
}

export class CreateSlotDto {
  @ApiProperty({ description: 'One of `GET /appointments/staff`' })
  @IsString()
  staffUserId!: string;

  @ApiProperty({ format: 'date-time', description: 'With its time zone' })
  @IsInstant()
  startsAt!: string;

  @ApiProperty({ format: 'date-time', description: 'With its time zone' })
  @IsInstant()
  endsAt!: string;
}

export class BookDto {
  @ApiProperty() @IsString() slotId!: string;
  @ApiProperty() @IsString() typeId!: string;
  @ApiPropertyOptional({ description: 'A child of the parent' })
  @IsOptional()
  @IsString()
  studentId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) note?: string;
}

export class StatusDto {
  @ApiProperty({ enum: AppointmentStatus }) @IsEnum(AppointmentStatus) status!: AppointmentStatus;
}

const PERIODS = ['upcoming', 'past'] as const;

export class AgendaQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ enum: PERIODS, default: 'upcoming' })
  @IsOptional()
  @IsIn(PERIODS)
  period?: (typeof PERIODS)[number];
}

export class AppointmentStaffDto {
  @ApiProperty() id!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty({ enum: UserRole }) role!: UserRole;
}

/** A name is null once the account it comes from does not exist any more. */
export class AppointmentSlotDto {
  @ApiProperty() id!: string;
  @ApiProperty() staffUserId!: string;
  @ApiProperty({ type: String, nullable: true }) staffName!: string | null;
  @ApiProperty({ enum: UserRole, nullable: true }) staffRole!: UserRole | null;
  @ApiProperty() startsAt!: Date;
  @ApiProperty() endsAt!: Date;
  @ApiProperty() isBooked!: boolean;
}

export class AppointmentDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: AppointmentStatus }) status!: AppointmentStatus;
  @ApiProperty() slotId!: string;
  @ApiProperty({ type: AppointmentSlotDto }) slot!: AppointmentSlotDto;
  @ApiProperty() typeId!: string;
  @ApiProperty({ type: String, nullable: true }) typeName!: string | null;
  @ApiProperty() parentUserId!: string;
  @ApiProperty({ type: String, nullable: true }) parentName!: string | null;
  @ApiProperty({ type: String, nullable: true }) studentId!: string | null;
  @ApiProperty({ type: String, nullable: true }) studentName!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'For the parent, the person they meet and the direction; null for anybody else',
  })
  note!: string | null;
  @ApiProperty() createdAt!: Date;
}

export class AppointmentsPageDto extends PageDto {
  @ApiProperty({ type: [AppointmentDto] }) items!: AppointmentDto[];
}
