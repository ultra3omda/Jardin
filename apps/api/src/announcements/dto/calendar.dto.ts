import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CalendarEventType } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

import { IsSchoolYear, Trimmed } from '../../classes/dto/class-fields';
import { AnnouncedSizeDto } from '../../common/r2/announced-size.dto';
import { IsCalendarDay } from '../../student-health/shared/request-fields';

export class EventsQueryDto {
  @ApiPropertyOptional({ example: '2026-2027', description: 'The year in progress by default.' })
  @IsOptional()
  @IsSchoolYear()
  schoolYear?: string;
}

export class CreateEventDto {
  @ApiProperty() @Trimmed() @IsString() @IsNotEmpty() @MaxLength(160) title!: string;
  @ApiProperty({ enum: CalendarEventType }) @IsEnum(CalendarEventType) type!: CalendarEventType;
  @ApiProperty({ example: '2026-10-15' }) @IsCalendarDay() startDate!: string;
  @ApiProperty({ example: '2026-10-15' }) @IsCalendarDay() endDate!: string;

  @ApiPropertyOptional({
    deprecated: true,
    description: 'Not read: an event belongs to the school year of its first day.',
  })
  @IsOptional()
  @IsString()
  schoolYear?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) notes?: string;
}

export class AttachmentUrlDto extends AnnouncedSizeDto {
  @ApiProperty() @IsString() contentType!: string;
}
