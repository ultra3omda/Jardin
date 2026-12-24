import { SUPPORTED_LOCALES, type Locale } from '@ecole-saas/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const STUDENTS_COUNT_RANGES = ['<50', '50-200', '200-500', '500+'] as const;
export type StudentsCountRange = (typeof STUDENTS_COUNT_RANGES)[number];

/** A value typed on one line: no line break, no spaces around. */
function singleLine({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : value;
}

/** An untouched form field is sent as '': `@IsOptional` only skips null and undefined. */
function blankToUndefined({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() || undefined : value;
}

function emailAddress({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export class CreateDemoRequestDto {
  @ApiProperty({ example: 'Karim', maxLength: 100 })
  @Transform(singleLine)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName!: string;

  @ApiProperty({ example: 'Ben Salem', maxLength: 100 })
  @Transform(singleLine)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName!: string;

  @ApiProperty({ example: 'directeur@ecole-exemple.tn', maxLength: 254 })
  @Transform(emailAddress)
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiPropertyOptional({ example: '+216 12 345 678' })
  @Transform(blankToUndefined)
  @IsOptional()
  @IsString()
  @Matches(/^\+?[\d\s-]{8,20}$/, { message: 'Format téléphone invalide' })
  phone?: string;

  @ApiProperty({ example: 'École Primaire Ibn Khaldoun', maxLength: 200 })
  @Transform(singleLine)
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  schoolName!: string;

  @ApiProperty({ enum: STUDENTS_COUNT_RANGES, example: '50-200' })
  @IsIn(STUDENTS_COUNT_RANGES)
  studentsCount!: StudentsCountRange;

  @ApiPropertyOptional({ maxLength: 2000 })
  @Transform(blankToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;

  @ApiProperty({ enum: SUPPORTED_LOCALES, description: 'Language of the page the form was on' })
  @IsIn(SUPPORTED_LOCALES)
  locale!: Locale;

  @ApiPropertyOptional({
    description: 'Cloudflare Turnstile token. Required when the API has TURNSTILE_SECRET_KEY.',
  })
  @Transform(blankToUndefined)
  @IsOptional()
  @IsString()
  turnstileToken?: string;

  @ApiPropertyOptional({
    description: 'Trap for robots: hidden from people, must stay empty.',
    maxLength: 200,
  })
  @Transform(blankToUndefined)
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;

  @ApiPropertyOptional({
    description: 'Time spent on the page before sending, in milliseconds.',
    example: 42000,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  elapsedMs?: number;
}

/**
 * What the former notification template reads (`common/email/templates/demo-request.tsx`).
 * It knows French and Arabic only and is no longer rendered: remove this with it.
 */
export type DemoRequestDto = Omit<CreateDemoRequestDto, 'locale'> & { locale: 'fr' | 'ar' };
