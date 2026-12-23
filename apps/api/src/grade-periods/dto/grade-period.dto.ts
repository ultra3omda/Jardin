import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';

export class CreateGradePeriodDto {
  @ApiProperty({ example: 'T1' })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name!: string;

  @ApiPropertyOptional({ example: '2025-2026' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{4}$/, { message: 'schoolYear must match "YYYY-YYYY"' })
  schoolYear?: string;

  @ApiProperty({ example: '2025-09-01' })
  @IsDateString()
  startDate!: string;

  @ApiProperty({ example: '2025-12-15' })
  @IsDateString()
  endDate!: string;
}

export class UpdateGradePeriodDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsJsonBoolean()
  isClosed?: boolean;
}

export class GradePeriodResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() schoolYear!: string;
  @ApiProperty() startDate!: Date;
  @ApiProperty() endDate!: Date;
  @ApiProperty() isClosed!: boolean;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}

export class ListGradePeriodsResponseDto {
  @ApiProperty({ type: [GradePeriodResponseDto] })
  items!: GradePeriodResponseDto[];
  @ApiProperty()
  total!: number;
}
