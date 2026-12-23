import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';
import { SubmissionStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** Devoirs (TAF) — DTOs. */

/** Phones already installed ask for no page and read only the first: it must be a long one. */
const MAX_PAGE_SIZE = 100;

export class ListChildHomeworkQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ default: MAX_PAGE_SIZE, maximum: MAX_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize: number = MAX_PAGE_SIZE;
}

export class ListHomeworkQueryDto extends ListChildHomeworkQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  classId?: string;
}

export class CreateHomeworkDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  classId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  subjectId?: string | null;

  @ApiProperty({ example: 'Exercices p.42' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ description: 'Consigne (texte)' })
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  instructions!: string;

  @ApiPropertyOptional({ description: 'The finalUrl given by POST /homework/attachment-upload-url' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  attachmentUrl?: string | null;

  @ApiProperty({ example: '2026-06-15', description: 'A day: the time sent with it is ignored' })
  @Matches(/^\d{4}-\d{2}-\d{2}(T|$)/, {
    message: '$property doit être une date au format AAAA-MM-JJ.',
  })
  @IsISO8601({ strict: true }, { message: "$property est une date qui n'existe pas." })
  dueDate!: string;
}

export class UpdateHomeworkDto extends PartialType(CreateHomeworkDto) {}

export class UpsertSubmissionDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  studentId!: string;

  @ApiProperty({ enum: SubmissionStatus })
  @IsEnum(SubmissionStatus)
  status!: SubmissionStatus;

  @ApiPropertyOptional({ description: 'Mot du prof. Left out, it stays; null removes it' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  feedback?: string | null;
}

const ATTACHMENT_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;

export class HomeworkAttachmentUploadDto {
  @ApiProperty({ enum: ATTACHMENT_MIMES })
  @IsString()
  @IsIn(ATTACHMENT_MIMES as unknown as string[])
  contentType!: string;
}

export class HomeworkAttachmentUploadResponseDto {
  @ApiProperty() uploadUrl!: string;
  @ApiProperty() finalUrl!: string;
  @ApiProperty() expiresIn!: number;
}

// ── Responses ────────────────────────────────────────────────────────────────

export class HomeworkResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() classId!: string;
  @ApiProperty() className!: string;
  @ApiPropertyOptional() subjectId?: string | null;
  @ApiPropertyOptional() subjectName?: string | null;
  @ApiProperty() title!: string;
  @ApiProperty() instructions!: string;
  @ApiPropertyOptional() attachmentUrl?: string | null;
  @ApiProperty() dueDate!: Date;
  @ApiProperty() createdById!: string;
  @ApiProperty() submissionCount!: number;
  @ApiProperty() submittedCount!: number;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}

export class HomeworkSubmissionResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiProperty({ description: 'False for a pupil who has changed class since' }) inClass!: boolean;
  @ApiProperty({ enum: SubmissionStatus }) status!: SubmissionStatus;
  @ApiPropertyOptional() submittedAt?: Date | null;
  @ApiPropertyOptional() feedback?: string | null;
}

export class HomeworkWithSubmissionsDto {
  @ApiProperty() homework!: HomeworkResponseDto;
  @ApiProperty({ type: [HomeworkSubmissionResponseDto] })
  submissions!: HomeworkSubmissionResponseDto[];
}

export class ListHomeworkResponseDto {
  @ApiProperty({ type: [HomeworkResponseDto] }) items!: HomeworkResponseDto[];
  @ApiProperty() total!: number;
}

/** Devoir tel que vu par un parent, avec le statut de SON enfant. */
export class ChildHomeworkDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiProperty() className!: string;
  @ApiPropertyOptional() subjectName?: string | null;
  @ApiProperty() title!: string;
  @ApiProperty() instructions!: string;
  @ApiPropertyOptional() attachmentUrl?: string | null;
  @ApiProperty() dueDate!: Date;
  @ApiProperty({ enum: SubmissionStatus }) status!: SubmissionStatus;
  @ApiProperty({ description: 'Whether the teacher said so: PENDING is also what nobody recorded' })
  recorded!: boolean;
}

export class ListChildHomeworkResponseDto {
  @ApiProperty({ type: [ChildHomeworkDto] }) items!: ChildHomeworkDto[];
  @ApiProperty() total!: number;
}
