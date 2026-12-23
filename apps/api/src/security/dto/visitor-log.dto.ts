import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { PageDto, SearchPageQueryDto } from '../../student-health/shared/list-page';
import { BlankToNull, IsInstant, MayBeLeftOut } from '../../student-health/shared/request-fields';

export class CreateVisitorLogDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(160) visitorName!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) reason?: string;
  @ApiProperty({ example: '2026-05-30T08:15:00.000Z' }) @IsInstant() checkInAt!: string;
  @ApiPropertyOptional({ type: String, nullable: true, example: '2026-05-30T09:00:00.000Z' })
  @IsOptional()
  @BlankToNull()
  @IsInstant()
  checkOutAt?: string | null;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) badgeNumber?: string;
}

export class UpdateVisitorLogDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(160) visitorName?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(300) reason?: string;
  @ApiPropertyOptional({ example: '2026-05-30T08:15:00.000Z' })
  @MayBeLeftOut()
  @IsInstant()
  checkInAt?: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: '2026-05-30T09:00:00.000Z' })
  @IsOptional()
  @BlankToNull()
  @IsInstant()
  checkOutAt?: string | null;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) badgeNumber?: string;
}

export class VisitorLogResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() visitorName!: string;
  @ApiPropertyOptional() reason?: string | null;
  @ApiProperty() checkInAt!: string;
  @ApiPropertyOptional() checkOutAt?: string | null;
  @ApiPropertyOptional() badgeNumber?: string | null;
  @ApiProperty() recordedById!: string;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

/** `search` looks in the name, the reason and the badge number. */
export class ListVisitorLogsQueryDto extends SearchPageQueryDto {}

export class ListVisitorLogsResponseDto extends PageDto {
  @ApiProperty({ type: [VisitorLogResponseDto] }) items!: VisitorLogResponseDto[];
}
