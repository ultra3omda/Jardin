import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, ValidateBy } from 'class-validator';

import { IsSchoolYear } from './class-fields';

/** `{ id: target }`, where both are plain text: anything richer could reach a query. */
function IsTargetMap(): PropertyDecorator {
  return ValidateBy({
    name: 'isTargetMap',
    validator: {
      validate: (value: unknown) =>
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.values(value).every((target) => typeof target === 'string'),
      defaultMessage: () => '$property must map ids to a class id or "GRADUATED"',
    },
  });
}

export class PromoteDto {
  @ApiProperty({ example: '2025-2026' }) @IsSchoolYear() fromYear!: string;
  @ApiProperty({ example: '2026-2027' }) @IsSchoolYear() toYear!: string;
  @ApiProperty({
    description: 'Map { fromClassId: toClassId | "GRADUATED" }. A class left out is ignored',
    type: 'object',
    additionalProperties: { type: 'string' },
  })
  @IsTargetMap()
  mapping!: Record<string, string>;

  @ApiPropertyOptional({
    description:
      'Map { studentId: toClassId | "GRADUATED" } for the pupils who do not follow their class: repeating the year, leaving…',
    type: 'object',
    additionalProperties: { type: 'string' },
  })
  @IsOptional()
  @IsTargetMap()
  exceptions?: Record<string, string>;
}

export type PromotionAction = 'PROMOTE' | 'GRADUATE' | 'SKIP';

export class PromotionPlanRowDto {
  @ApiProperty() fromClassId!: string;
  @ApiProperty() fromClassName!: string;
  @ApiProperty({ description: 'Current pupils of the class' }) studentCount!: number;
  @ApiProperty({ enum: ['PROMOTE', 'GRADUATE', 'SKIP'] }) action!: PromotionAction;
  @ApiProperty({ type: String, nullable: true }) toClassId!: string | null;
  @ApiProperty({ type: String, nullable: true }) toClassName!: string | null;
  @ApiProperty({ description: 'The target is not a class of `toYear`: the commit will refuse' })
  isTargetMissing!: boolean;
}

export enum LeftBehindReason {
  NO_CLASS = 'NO_CLASS',
  CLASS_DELETED = 'CLASS_DELETED',
  /** The class is of the source year, and nothing was chosen for it. */
  CLASS_IGNORED = 'CLASS_IGNORED',
  /** Still in a class of an earlier year than the source one. */
  OTHER_YEAR = 'OTHER_YEAR',
}

export class LeftBehindPupilDto {
  @ApiProperty() studentId!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty({ type: String, nullable: true }) className!: string | null;
  @ApiProperty({ type: String, nullable: true }) schoolYear!: string | null;
  @ApiProperty({ enum: LeftBehindReason }) reason!: LeftBehindReason;
}

export class PromotionPreviewDto {
  @ApiProperty({ type: [PromotionPlanRowDto] }) plan!: PromotionPlanRowDto[];
  @ApiProperty({ description: 'Pupils who would move or leave' }) total!: number;
  @ApiProperty({
    type: [LeftBehindPupilDto],
    description: 'Current pupils who would be in no class of `toYear`',
  })
  leftBehind!: LeftBehindPupilDto[];
}

export class PromotionResultDto {
  @ApiProperty({ description: 'Pupils who moved, those who left included' }) promoted!: number;
  @ApiProperty({ description: 'Pupils who left the school' }) graduated!: number;
  @ApiProperty() logId!: string;
}

export class PromotionAuthorDto {
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
}

export class PastPromotionDto {
  @ApiProperty() id!: string;
  @ApiProperty() fromYear!: string;
  @ApiProperty() toYear!: string;
  @ApiProperty() studentCount!: number;
  @ApiProperty() executedAt!: Date;
  @ApiProperty({ type: PromotionAuthorDto, nullable: true }) executedBy!: PromotionAuthorDto | null;
  @ApiProperty({ type: Date, nullable: true }) undoneAt!: Date | null;
  @ApiProperty() canBeUndone!: boolean;
}

export class PastPromotionsDto {
  @ApiProperty({ type: [PastPromotionDto], description: 'Latest first' })
  items!: PastPromotionDto[];
}

export class PromotionUndoneDto {
  @ApiProperty({ description: 'Pupils back in their former class' }) restored!: number;
  @ApiProperty({
    description: 'Pupils left where they are: moved since, archived, or former class deleted',
  })
  left!: number;
}
