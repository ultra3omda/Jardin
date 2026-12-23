import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, Min, MinLength } from 'class-validator';

import { EvaluationResponseDto, GradeResponseDto, TermDto } from './evaluation.dto';

export const DEFAULT_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;
const SCHOOL_YEAR_FORMAT = /^\d{4}-\d{4}$/;

export class ListEvaluationsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  classId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  gradePeriodId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  subjectId?: string;

  @ApiPropertyOptional({
    example: '2026-2027',
    description: 'The current year by default, unless a class or a term is given',
  })
  @IsOptional()
  @Matches(SCHOOL_YEAR_FORMAT)
  schoolYear?: string;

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

/** A test with the names a screen shows next to it. */
export class NamedEvaluationDto extends EvaluationResponseDto {
  @ApiProperty() className!: string;
  @ApiProperty() subjectName!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) subjectEmoji!: string | null;
  @ApiProperty() gradePeriodName!: string;
  @ApiProperty({ example: '2026-2027' }) schoolYear!: string;
  @ApiProperty({ description: 'A test of a closed term can no longer be changed' })
  isPeriodClosed!: boolean;
  @ApiProperty({ description: 'Grades that deleting the test would erase' }) gradeCount!: number;
}

export class ListEvaluationsResponseDto {
  @ApiProperty({ type: [NamedEvaluationDto] }) items!: NamedEvaluationDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
}

export class GradebookPupilDto {
  @ApiProperty() id!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty({ description: 'No longer in the class; listed for the grades received there' })
  leftClass!: boolean;
}

export class EvaluationWithGradesResponseDto {
  @ApiProperty({ type: NamedEvaluationDto }) evaluation!: NamedEvaluationDto;
  @ApiProperty({ type: [GradeResponseDto] }) grades!: GradeResponseDto[];
  @ApiProperty({ type: [GradebookPupilDto] }) pupils!: GradebookPupilDto[];
  @ApiProperty({ description: 'Whether this person may enter grades today' }) canEdit!: boolean;
}

export class GradeSheetQueryDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  classId!: string;

  @ApiPropertyOptional({ description: 'The current term of the year of the class by default' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  gradePeriodId?: string;
}

export class SheetTermDto extends TermDto {
  @ApiProperty() startDate!: Date;
  @ApiProperty() endDate!: Date;
  @ApiProperty() isClosed!: boolean;
}

export class SheetGradeDto {
  @ApiProperty() studentId!: string;
  @ApiProperty() score!: number;
}

export class SheetEvaluationDto {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty() date!: Date;
  @ApiProperty() maxScore!: number;
  @ApiProperty() subjectId!: string;
  @ApiProperty() subjectName!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) subjectEmoji!: string | null;
  @ApiProperty({ type: [SheetGradeDto] }) grades!: SheetGradeDto[];
}

/** The grade sheet of a class for one term, in one answer. */
export class GradeSheetDto {
  @ApiProperty() classId!: string;
  @ApiProperty() className!: string;
  @ApiProperty({ example: '2026-2027' }) schoolYear!: string;
  @ApiProperty({ type: [SheetTermDto], description: 'Terms to choose from, in order' })
  periods!: SheetTermDto[];
  @ApiPropertyOptional({ type: SheetTermDto, nullable: true }) period!: SheetTermDto | null;
  @ApiProperty({ description: 'Whether this person may enter grades in it today' })
  canEdit!: boolean;
  @ApiProperty({ type: [GradebookPupilDto] }) pupils!: GradebookPupilDto[];
  @ApiProperty({ type: [SheetEvaluationDto] }) evaluations!: SheetEvaluationDto[];
}
