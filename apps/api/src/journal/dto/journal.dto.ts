import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ChildMood } from '@prisma/client';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsEnum, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, MinLength, ValidateNested } from 'class-validator';

import { IsCalendarDay } from '../../attendance/classroom/calendar-day';
import { AnnouncedSizeDto } from '../../common/r2/announced-size.dto';

/** Far above any group: only protects the API from an absurd volume. */
const MAX_CHILDREN_PER_GROUP = 500;

/** What the application on phones shows at once: it asks for no page. */
const MAX_PAGE_SIZE = 500;

/** The content of an entry. Through POST /journal empty fields are ignored; elsewhere they are erased. */
export class UpdateDailyLogDto {
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() @MaxLength(200) meals?: string | null;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() @MaxLength(200) nap?: string | null;
  @ApiPropertyOptional({ enum: ChildMood, nullable: true }) @IsOptional() @IsEnum(ChildMood) mood?: ChildMood | null;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() @MaxLength(200) bathroom?: string | null;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() @MaxLength(2000) activitiesNote?: string | null;
  @ApiPropertyOptional({ nullable: true }) @IsOptional() @IsString() @MaxLength(2000) generalNote?: string | null;
  @ApiPropertyOptional({ nullable: true, description: 'Photo du jour : le finalUrl rendu par photo-upload-url' })
  @IsOptional() @IsString() @MaxLength(1000) photoUrl?: string | null;
}

export class CreateDailyLogDto extends UpdateDailyLogDto {
  @ApiProperty() @IsString() @MinLength(1) studentId!: string;
  @ApiProperty({ example: '2026-05-30' }) @IsCalendarDay() date!: string;
}

export class GroupJournalEntryDto extends UpdateDailyLogDto {
  @ApiProperty() @IsString() @MinLength(1) studentId!: string;
}

export class GroupJournalDto {
  @ApiProperty() @IsString() @IsNotEmpty() classId!: string;
  @ApiProperty({ example: '2026-05-30' }) @IsCalendarDay() date!: string;
  @ApiProperty({ type: [GroupJournalEntryDto] })
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(MAX_CHILDREN_PER_GROUP)
  @ArrayUnique((entry: GroupJournalEntryDto) => entry.studentId, { message: 'Un enfant figure deux fois dans la liste.' })
  @ValidateNested({ each: true }) @Type(() => GroupJournalEntryDto)
  entries!: GroupJournalEntryDto[];
}

export class ListJournalQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() studentId?: string;
  @ApiPropertyOptional({ description: 'The children who are in this class today' })
  @IsOptional() @IsString() classId?: string;
  @ApiPropertyOptional({ example: '2026-05-30' }) @IsOptional() @IsCalendarDay() date?: string;
  @ApiPropertyOptional({ default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page: number = 1;
  @ApiPropertyOptional({ default: MAX_PAGE_SIZE, maximum: MAX_PAGE_SIZE })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(MAX_PAGE_SIZE)
  pageSize: number = MAX_PAGE_SIZE;
}

export class DailyLogResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiProperty() date!: string;
  @ApiPropertyOptional() meals?: string | null;
  @ApiPropertyOptional() nap?: string | null;
  @ApiPropertyOptional({ enum: ChildMood }) mood?: ChildMood | null;
  @ApiPropertyOptional() bathroom?: string | null;
  @ApiPropertyOptional() activitiesNote?: string | null;
  @ApiPropertyOptional() generalNote?: string | null;
  @ApiPropertyOptional() photoUrl?: string | null;
  @ApiProperty() authorId!: string;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListJournalResponseDto {
  @ApiProperty({ type: [DailyLogResponseDto] }) items!: DailyLogResponseDto[];
  @ApiProperty() total!: number;
}

const JOURNAL_PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export class JournalPhotoUploadDto extends AnnouncedSizeDto {
  @ApiProperty({ enum: JOURNAL_PHOTO_MIMES })
  @IsString()
  @IsIn(JOURNAL_PHOTO_MIMES as unknown as string[])
  contentType!: string;
}

export class JournalPhotoUploadResponseDto {
  @ApiProperty() uploadUrl!: string;
  @ApiProperty() finalUrl!: string;
  @ApiProperty() expiresIn!: number;
}
