import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';
import { RelationType, Sex, StudentStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

/** `strict` refuses the days that do not exist, which `new Date` moves to the next month. */
const REAL_DAY = { strict: true };

/** Unlike `IsOptional`, lets a field be left out but not emptied. */
const IsNotEmptied = (): PropertyDecorator => ValidateIf((_, value) => value !== undefined);

/**
 * V2 — Module Élèves : DTOs.
 * Décision D24 — 15 champs "Complet" (identité + scolarité + famille + contact + langue + médical light + photo).
 * Spec : docs/superpowers/specs/2026-05-25-v2-eleves-module-design.md
 */
export class CreateStudentDto {
  // — Identité —
  @ApiProperty({ example: 'Alice', maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName!: string;

  @ApiProperty({ example: 'Ben Salem', maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName!: string;

  @ApiProperty({ example: '2018-09-15', description: 'ISO 8601 date (YYYY-MM-DD)' })
  @IsDateString(REAL_DAY)
  dateOfBirth!: string;

  @ApiProperty({ enum: Sex, example: Sex.F })
  @IsEnum(Sex)
  sex!: Sex;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'TN',
    description: 'ISO 3166-1 alpha-2 (TN, FR, DZ, MA...)',
  })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  nationality?: string | null;

  // — Scolarité —
  @ApiPropertyOptional({
    example: 'CP-A',
    maxLength: 50,
    description:
      "Nom d'une classe de l'année scolaire en cours, quand on ne connaît pas son id. Ignoré si `classId` est fourni. Au moins l'un des deux (classId/classroom) est requis à la création.",
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  classroom?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'cl_abc123',
    description:
      'Lot 3 — id (cuid2) de la classe rattachée. Source de vérité ; synchronise `classroom`. `null` retire l’élève de sa classe (mise à jour).',
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  classId?: string | null;

  @ApiPropertyOptional({ example: '2024-09-01', description: 'ISO 8601 date; défaut = today' })
  @IsOptional()
  @IsDateString(REAL_DAY)
  enrollmentDate?: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  previousSchooling?: string | null;

  // — Famille —
  @ApiProperty({
    example: 'parent@example.tn',
    maxLength: 254,
    description:
      "Adresse de contact du parent/tuteur. Le compte parent qui l'utilise est lié à l'élève, seul lien qui donne accès à la fiche.",
  })
  @IsEmail()
  @MaxLength(254)
  parentEmail!: string;

  @ApiPropertyOptional({
    enum: RelationType,
    default: RelationType.MOTHER,
    description: 'Nature du lien du parent rattaché (défaut : MÈRE).',
  })
  @IsOptional()
  @IsEnum(RelationType)
  parentRelationType?: RelationType;

  @ApiPropertyOptional({ example: 0, default: 0, maximum: 20 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  siblingsCount?: number;

  // — Contact —
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  addressLine?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'TN',
    default: 'TN',
    description: 'ISO 3166-1 alpha-2',
  })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  country?: string | null;

  // — Langue —
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'ar',
    description: 'ISO 639-1 alpha-2 (ar, fr, en...)',
  })
  @IsOptional()
  @IsString()
  @Length(2, 2)
  motherTongue?: string | null;

  // — Santé (light V2, médical strict V8) —
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 2000,
    description: 'WARNING RGPD — light V2, médical strict en V8',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  medicalNotes?: string | null;
}

/**
 * Only what changes is sent. `null` empties a field that can be empty; the
 * others — name, birth date, contact address… — are left out or given a value.
 */
export class UpdateStudentDto extends PartialType(CreateStudentDto, { skipNullProperties: false }) {
  @ApiPropertyOptional({
    maxLength: 50,
    description:
      "Nom d'une classe de l'année scolaire en cours. Sans effet s'il est celui déjà affiché sur la fiche.",
  })
  @IsNotEmptied()
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  classroom?: string;

  @ApiPropertyOptional({ example: '2024-09-01' })
  @IsNotEmptied()
  @IsDateString(REAL_DAY)
  enrollmentDate?: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'The finalUrl given by POST /students/:id/photo-upload-url. `null` removes the photo.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  photoUrl?: string | null;

  @ApiPropertyOptional({ enum: RelationType })
  @IsNotEmptied()
  @IsEnum(RelationType)
  parentRelationType?: RelationType;

  @ApiPropertyOptional({ maximum: 20 })
  @IsNotEmptied()
  @IsInt()
  @Min(0)
  @Max(20)
  siblingsCount?: number;

  @ApiPropertyOptional({
    enum: StudentStatus,
    description:
      'ALUMNI: the pupil graduated or left, and no longer has a class. Giving a class makes them ACTIVE again.',
  })
  @IsNotEmptied()
  @IsEnum(StudentStatus)
  status?: StudentStatus;
}

/** Whom a list shows. */
export enum StudentListStatus {
  /** In the school today. */
  ACTIVE = 'ACTIVE',
  /** Graduated or left. */
  ALUMNI = 'ALUMNI',
  /** Removed from the lists by the direction, who can bring them back. */
  ARCHIVED = 'ARCHIVED',
}

/** Value of `classId` that asks for the pupils without a class. */
export const WITHOUT_CLASS = 'none';

export class ListStudentsQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 25, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Filtre ILIKE : chaque mot doit figurer dans firstName ou lastName',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({
    maxLength: 100,
    deprecated: true,
    description:
      "Nom d'une classe de l'année en cours : renvoie les élèves de cette classe. Préférer `classId`.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  classroom?: string;

  @ApiPropertyOptional({
    maxLength: 40,
    description: `Lot 3 — élèves de cette classe ; \`${WITHOUT_CLASS}\` pour ceux qui n'en ont pas`,
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  classId?: string;

  @ApiPropertyOptional({
    enum: StudentListStatus,
    description:
      'Par défaut les élèves présents (un parent voit aussi ses enfants partis). ARCHIVED : direction seulement.',
  })
  @IsOptional()
  @IsEnum(StudentListStatus)
  status?: StudentListStatus;
}
