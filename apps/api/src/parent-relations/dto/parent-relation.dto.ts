import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RelationType } from '@prisma/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';

/**
 * V3-A — Crée un lien parent (User role=PARENT) ↔ élève.
 *
 * Le parentUserId DOIT correspondre à un User existant avec role=PARENT dans
 * le même tenant (vérifié côté service). L'unicité (parentUserId, studentId)
 * est enforced par index unique DB.
 */
export class CreateParentRelationDto {
  @ApiProperty({ description: 'User ID du parent (rôle PARENT)', example: 'cuid2_parent_xxx' })
  @IsString()
  @MinLength(1)
  parentUserId!: string;

  @ApiProperty({ description: 'Student ID', example: 'cuid2_student_xxx' })
  @IsString()
  @MinLength(1)
  studentId!: string;

  @ApiProperty({ enum: RelationType, description: 'Nature du lien' })
  @IsEnum(RelationType)
  relationType!: RelationType;

  @ApiPropertyOptional({ default: false, description: 'Contact principal pour la communication' })
  @IsOptional()
  @IsJsonBoolean()
  isPrimaryContact?: boolean;
}

/**
 * V3-A — Update partiel : seuls relationType + isPrimaryContact mutables.
 * Pour changer le parent OU l'élève, supprimer + recréer.
 */
export class UpdateParentRelationDto {
  @ApiPropertyOptional({ enum: RelationType })
  @IsOptional()
  @IsEnum(RelationType)
  relationType?: RelationType;

  @ApiPropertyOptional({ description: 'Contact principal' })
  @IsOptional()
  @IsJsonBoolean()
  isPrimaryContact?: boolean;
}

/** Query filter : at least one of studentId/parentUserId required (validated in service). */
export class ListParentRelationsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  studentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  parentUserId?: string;
}

export class ParentSummaryDto {
  @ApiProperty() id!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty({ description: 'false once the account is closed: this parent receives nothing' })
  isActive!: boolean;
  @ApiPropertyOptional({ description: 'Left out for a teacher' })
  email?: string;
  @ApiPropertyOptional({ type: String, nullable: true, description: 'For the direction only' })
  phone?: string | null;
}

export class LinkedStudentDto {
  @ApiProperty() id!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty() classroom!: string;
}

export class ParentRelationResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  parentUserId!: string;

  @ApiProperty()
  studentId!: string;

  @ApiProperty({ enum: RelationType })
  relationType!: RelationType;

  @ApiProperty()
  isPrimaryContact!: boolean;

  @ApiProperty()
  createdAt!: Date;

  @ApiPropertyOptional({
    type: ParentSummaryDto,
    description: 'Joined parent summary (when expanding from student side)',
  })
  parent?: ParentSummaryDto;

  @ApiPropertyOptional({
    type: LinkedStudentDto,
    description: 'Joined student summary (when expanding from parent side)',
  })
  student?: LinkedStudentDto;
}

export class ListParentRelationsResponseDto {
  @ApiProperty({ type: [ParentRelationResponseDto] })
  items!: ParentRelationResponseDto[];

  @ApiProperty()
  total!: number;
}
