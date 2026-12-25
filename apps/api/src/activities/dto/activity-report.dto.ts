import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { AnnouncedSizeDto } from '../../common/r2/announced-size.dto';
import { IsJsonBoolean } from '../../common/validation/is-json-boolean';

/** Each of them is fetched every time the report is printed. */
export const MAX_PHOTOS = 20;

export class UpsertReportDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(160) title!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(5000) summary!: string;
  @ApiPropertyOptional({ type: [String], maxItems: MAX_PHOTOS })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MAX_PHOTOS)
  @IsString({ each: true })
  @MaxLength(1000, { each: true })
  photoUrls?: string[];
  @ApiPropertyOptional() @IsOptional() @IsJsonBoolean() visibleToParent?: boolean;
}

export class ActivityReportResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() activityId!: string;
  @ApiProperty() title!: string;
  @ApiProperty() summary!: string;
  @ApiProperty({ type: [String] }) photoUrls!: string[];
  @ApiProperty() visibleToParent!: boolean;
  @ApiProperty() generatedAt!: string;
}

export class ReportPhotoUrlDto extends AnnouncedSizeDto {
  @ApiProperty() @IsString() contentType!: string;
}
