import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DrillType } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

import { PageDto, PageQueryDto } from '../../student-health/shared/list-page';
import { IsInstant, MayBeLeftOut } from '../../student-health/shared/request-fields';

export class CreateSafetyDrillDto {
  @ApiProperty({ enum: DrillType }) @IsEnum(DrillType) type!: DrillType;
  @ApiProperty({ example: '2026-05-30T11:00:00.000Z' }) @IsInstant() conductedAt!: string;
  @ApiPropertyOptional({ minimum: 1, maximum: 1440 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  durationMin?: number;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(5000) notes?: string;
}

export class UpdateSafetyDrillDto {
  @ApiPropertyOptional({ enum: DrillType }) @IsOptional() @IsEnum(DrillType) type?: DrillType;
  @ApiPropertyOptional({ example: '2026-05-30T11:00:00.000Z' })
  @MayBeLeftOut()
  @IsInstant()
  conductedAt?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 1440 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1440)
  durationMin?: number;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(5000) notes?: string;
}

export class SafetyDrillResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: DrillType }) type!: DrillType;
  @ApiProperty() conductedAt!: string;
  @ApiPropertyOptional() durationMin?: number | null;
  @ApiPropertyOptional() notes?: string | null;
  @ApiProperty() recordedById!: string;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListSafetyDrillsQueryDto extends PageQueryDto {}

export class ListSafetyDrillsResponseDto extends PageDto {
  @ApiProperty({ type: [SafetyDrillResponseDto] }) items!: SafetyDrillResponseDto[];
}
