import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';

export class CreateSubjectDto {
  @ApiProperty({ example: 'Mathématiques' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;

  @ApiPropertyOptional({ example: 'MATH' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  code?: string;

  @ApiPropertyOptional({ example: '📐' })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  emoji?: string;

  @ApiPropertyOptional({ example: 1, minimum: 1, maximum: 10 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  coefficient?: number;

  @ApiPropertyOptional({
    type: [String],
    example: ['CP', 'CE1'],
    description: 'Lot 3 — niveaux où la matière s\'applique. Vide = tous niveaux.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  levels?: string[];
}

export class UpdateSubjectDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(8)
  emoji?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 10 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  coefficient?: number;

  @ApiPropertyOptional({ type: [String], example: ['CP', 'CE1'] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(30, { each: true })
  levels?: string[];

  @ApiPropertyOptional({
    description: 'true: no longer offered, grades kept; false: offered again',
  })
  @IsOptional()
  @IsJsonBoolean()
  archived?: boolean;
}


export class SubjectResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional() code?: string | null;
  @ApiPropertyOptional() emoji?: string | null;
  @ApiProperty() coefficient!: number;
  @ApiProperty({ type: [String] }) levels!: string[];
  @ApiPropertyOptional({ type: Date, nullable: true }) archivedAt!: Date | null;
  @ApiProperty({ description: 'Has tests or homework: can be archived, not deleted' })
  isUsed!: boolean;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}

export class ListSubjectsResponseDto {
  @ApiProperty({ type: [SubjectResponseDto] })
  items!: SubjectResponseDto[];
  @ApiProperty()
  total!: number;
}
