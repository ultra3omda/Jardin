import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AnnouncementAudience, AnnouncementKind } from '@prisma/client';
import { IsEnum, IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';

import { PageDto } from '../../student-health/shared/list-page';
import { IsInstant, MayBeLeftOut } from '../../student-health/shared/request-fields';

const MAX_TITLE_LENGTH = 200;
const MAX_BODY_LENGTH = 10_000;

/** The readers click on it: a link to a script, or one that travels in clear, is refused. */
const DOCUMENT_LINK = { protocols: ['https'], require_protocol: true };

export class CreateAnnouncementDto {
  @ApiProperty({ maxLength: MAX_TITLE_LENGTH })
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_TITLE_LENGTH)
  title!: string;

  @ApiProperty({ maxLength: MAX_BODY_LENGTH })
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_BODY_LENGTH)
  body!: string;

  @ApiPropertyOptional({ enum: AnnouncementAudience, default: 'ALL' })
  @IsOptional()
  @IsEnum(AnnouncementAudience)
  audience?: AnnouncementAudience;

  @ApiPropertyOptional({ enum: AnnouncementKind, default: 'NEWS' })
  @IsOptional()
  @IsEnum(AnnouncementKind)
  kind?: AnnouncementKind;

  @ApiPropertyOptional({ nullable: true, description: 'The PDF of a circular (https)' })
  @IsOptional()
  @IsUrl(DOCUMENT_LINK)
  attachmentUrl?: string | null;

  @ApiPropertyOptional({
    description: 'ISO 8601 with its zone, now by default. Nobody reads it or is told before.',
  })
  @IsOptional()
  @IsInstant()
  publishAt?: string;
}

/** Only what changes. */
export class UpdateAnnouncementDto {
  @ApiPropertyOptional({ maxLength: MAX_TITLE_LENGTH })
  @MayBeLeftOut()
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_TITLE_LENGTH)
  title?: string;

  @ApiPropertyOptional({ maxLength: MAX_BODY_LENGTH })
  @MayBeLeftOut()
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_BODY_LENGTH)
  body?: string;

  @ApiPropertyOptional({ enum: AnnouncementAudience })
  @MayBeLeftOut()
  @IsEnum(AnnouncementAudience)
  audience?: AnnouncementAudience;

  @ApiPropertyOptional({ enum: AnnouncementKind })
  @MayBeLeftOut()
  @IsEnum(AnnouncementKind)
  kind?: AnnouncementKind;

  @ApiPropertyOptional({ nullable: true, description: 'The PDF of a circular (https)' })
  @IsOptional()
  @IsUrl(DOCUMENT_LINK)
  attachmentUrl?: string | null;

  @ApiPropertyOptional({ description: 'ISO 8601 with its zone' })
  @MayBeLeftOut()
  @IsInstant()
  publishAt?: string;
}

export class AnnouncementResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() body!: string;
  @ApiProperty({ enum: AnnouncementAudience }) audience!: AnnouncementAudience;
  @ApiProperty({ enum: AnnouncementKind }) kind!: AnnouncementKind;
  @ApiPropertyOptional({ nullable: true }) attachmentUrl!: string | null;
  @ApiProperty() authorId!: string;
  @ApiProperty() authorName!: string;
  @ApiProperty() publishAt!: Date;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}

export class ListAnnouncementsResponseDto extends PageDto {
  @ApiProperty({ type: [AnnouncementResponseDto] }) items!: AnnouncementResponseDto[];
}
