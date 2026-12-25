import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ObservationCategory, ObservationMediaKind } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

import { IsNotBlank } from '../../attendance/classroom/not-blank';
import { AnnouncedSizeDto } from '../../common/r2/announced-size.dto';
import { IsJsonBoolean } from '../../common/validation/is-json-boolean';

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 20;
const MAX_TITLE_LENGTH = 160;
const MAX_CONTENT_LENGTH = 5000;
const MAX_MEDIA = 10;
/** Far above any class: only protects the API from an absurd volume. */
const MAX_PUPILS = 500;

export class ObservationMediaRefDto {
  @ApiProperty({ enum: ObservationMediaKind })
  @IsEnum(ObservationMediaKind)
  kind!: ObservationMediaKind;

  @ApiProperty({ description: 'The finalUrl given by POST /observations/media-upload-url' })
  @IsString()
  @MaxLength(1000)
  url!: string;
}

/** What an observation says, whoever it is about. */
export class ObservationWordsDto {
  @ApiProperty({ enum: ObservationCategory })
  @IsEnum(ObservationCategory)
  category!: ObservationCategory;

  @ApiProperty()
  @IsString()
  @IsNotBlank('Écrivez un titre.')
  @MaxLength(MAX_TITLE_LENGTH)
  title!: string;

  @ApiProperty()
  @IsString()
  @IsNotBlank('Écrivez ce qui a été observé.')
  @MaxLength(MAX_CONTENT_LENGTH)
  content!: string;

  @ApiProperty({ example: '2026-10-14T09:00:00.000Z' })
  @IsISO8601({ strict: true })
  observedAt!: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsJsonBoolean()
  visibleToParent?: boolean;

  @ApiPropertyOptional({ type: [ObservationMediaRefDto] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_MEDIA)
  @ValidateNested({ each: true })
  @Type(() => ObservationMediaRefDto)
  media?: ObservationMediaRefDto[];
}

export class CreateObservationDto extends ObservationWordsDto {
  @ApiProperty() @IsString() studentId!: string;
}

export class BulkObservationDto extends ObservationWordsDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MAX_PUPILS)
  @IsString({ each: true })
  studentIds!: string[];
}

export class UpdateObservationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotBlank('Écrivez un titre.')
  @MaxLength(MAX_TITLE_LENGTH)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotBlank('Écrivez ce qui a été observé.')
  @MaxLength(MAX_CONTENT_LENGTH)
  content?: string;

  @ApiPropertyOptional({ enum: ObservationCategory })
  @IsOptional()
  @IsEnum(ObservationCategory)
  category?: ObservationCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsJsonBoolean()
  visibleToParent?: boolean;
}

export class ObservationFiltersDto {
  @ApiPropertyOptional() @IsOptional() @IsString() studentId?: string;

  @ApiPropertyOptional({ description: 'The pupils who are in this class today' })
  @IsOptional()
  @IsString()
  classId?: string;

  @ApiPropertyOptional({ enum: ObservationCategory })
  @IsOptional()
  @IsEnum(ObservationCategory)
  category?: ObservationCategory;
}

export class ListObservationsQueryDto extends ObservationFiltersDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: DEFAULT_PAGE_SIZE, maximum: MAX_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize: number = DEFAULT_PAGE_SIZE;
}

export class MediaUploadUrlDto extends AnnouncedSizeDto {
  @ApiProperty() @IsString() contentType!: string;
}

// ── Responses ────────────────────────────────────────────────────────────────

export class ObservationMediaDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ObservationMediaKind }) kind!: ObservationMediaKind;
  @ApiProperty() url!: string;
}

export class ObservationResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiProperty() authorId!: string;
  @ApiProperty({ type: String, nullable: true }) authorName!: string | null;
  @ApiProperty({ enum: ObservationCategory }) category!: ObservationCategory;
  @ApiProperty() title!: string;
  @ApiProperty() content!: string;
  @ApiProperty() observedAt!: Date;
  @ApiProperty() visibleToParent!: boolean;
  @ApiProperty({ type: String, nullable: true }) batchId!: string | null;
  @ApiProperty({ type: [ObservationMediaDto] }) media!: ObservationMediaDto[];
  @ApiProperty({ description: 'Whether the caller may change, share and remove it' })
  canChange!: boolean;
}

export class ListObservationsResponseDto {
  @ApiProperty({ type: [ObservationResponseDto] }) items!: ObservationResponseDto[];
  @ApiProperty() total!: number;
}

export class BulkObservationResponseDto {
  @ApiProperty() batchId!: string;
  @ApiProperty({ description: 'How many pupils have it, this time or a moment ago' })
  created!: number;
}

export class MediaUploadUrlResponseDto {
  @ApiProperty() uploadUrl!: string;
  @ApiProperty() finalUrl!: string;
  @ApiProperty({ enum: ObservationMediaKind }) kind!: ObservationMediaKind;
  @ApiProperty() expiresIn!: number;
}
