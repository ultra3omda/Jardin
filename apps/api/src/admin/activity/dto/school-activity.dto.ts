import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const BEGINNING_OF_AN_ACTION = /^[a-z_]+\.[a-z_.]*$/;

/** The school is the one of whoever asks: it cannot be asked for. */
export class SchoolActivityQueryDto {
  @ApiPropertyOptional({ description: 'What this person did' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  personId?: string;

  @ApiPropertyOptional({
    example: 'student.',
    description: 'One action (`student.deleted`), or all those that begin alike (`student.`)',
  })
  @IsOptional()
  @MaxLength(120)
  @Matches(BEGINNING_OF_AN_ACTION)
  action?: string;

  @ApiPropertyOptional({ example: '2026-09-01', description: 'First day, at the school' })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(DAY)
  from?: string;

  @ApiPropertyOptional({ example: '2026-09-30', description: 'Last day, included' })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(DAY)
  to?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: DEFAULT_PAGE_SIZE, minimum: 1, maximum: MAX_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize?: number;
}

export class ActivityPersonDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: UserRole }) role!: UserRole;
}

export class SchoolActivityDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'student.deleted' }) action!: string;
  @ApiProperty({ example: 'student' }) resource!: string;
  @ApiPropertyOptional({
    type: ActivityPersonDto,
    nullable: true,
    description: 'Null when Klasso did it: nobody of the school was signed in',
  })
  actor!: ActivityPersonDto | null;
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'Only for those who work at the school, never for a parent',
  })
  ip!: string | null;
  @ApiProperty({ type: Object, description: 'Ids and values. Long lists are shortened' })
  details!: object;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'number' },
    description: 'How long the shortened lists were',
  })
  listLengths!: Record<string, number>;
  @ApiProperty() createdAt!: string;
}

export class SchoolActivityPageDto {
  @ApiProperty({ type: [SchoolActivityDto] }) items!: SchoolActivityDto[];
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'string' },
    description: 'What the ids found in the details are called, for those the school knows',
  })
  names!: Record<string, string>;
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
}
