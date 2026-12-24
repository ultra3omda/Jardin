import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

import {
  GradebookPupilDto,
  GradeSheetQueryDto,
  SheetTermDto,
} from '../../evaluations/dto/gradebook.dto';

/** Far above any class; keeps one request to one class. */
const MAX_CARDS_PER_REQUEST = 200;

export enum CardStatus {
  /** No grade in the term: there is nothing to issue. */
  NO_GRADES = 'NO_GRADES',
  /** Graded, not issued yet: families do not see it. */
  READY = 'READY',
  ISSUED = 'ISSUED',
  /** Issued, but the grades have changed since. */
  OUTDATED = 'OUTDATED',
}

export class ClassBulletinsQueryDto extends GradeSheetQueryDto {}

export class ClassPdfQueryDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  classId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  gradePeriodId!: string;
}

export class GenerateClassBulletinsDto extends ClassPdfQueryDto {
  @ApiPropertyOptional({
    type: [String],
    description: 'Pupils whose card is issued, or issued again; those without a card by default',
  })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MAX_CARDS_PER_REQUEST)
  @IsString({ each: true })
  studentIds?: string[];
}

export class PupilCardDto implements Omit<GradebookPupilDto, 'id'> {
  @ApiProperty() studentId!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty() leftClass!: boolean;
  @ApiProperty({ enum: CardStatus }) status!: CardStatus;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'From the grades of today' })
  average!: number | null;
  @ApiPropertyOptional({ type: Number, nullable: true, description: 'As printed on the card' })
  issuedAverage!: number | null;
  @ApiPropertyOptional({ type: String, nullable: true }) generatedAt!: string | null;
}

/** The report cards of a class for one term, in one answer. */
export class ClassBulletinsDto {
  @ApiProperty() classId!: string;
  @ApiProperty() className!: string;
  @ApiProperty({ example: '2026-2027' }) schoolYear!: string;
  @ApiProperty({ type: [SheetTermDto], description: 'Terms to choose from, in order' })
  periods!: SheetTermDto[];
  @ApiPropertyOptional({ type: SheetTermDto, nullable: true }) period!: SheetTermDto | null;
  @ApiProperty({ description: 'Whether this person may issue cards' }) canIssue!: boolean;
  @ApiProperty({ type: [PupilCardDto] }) pupils!: PupilCardDto[];
}

export class SkippedCardDto {
  @ApiProperty() studentId!: string;
  @ApiProperty({ enum: ['NO_GRADES_IN_PERIOD', 'STUDENT_NOT_IN_CLASS'] }) code!: string;
}

export class ClassIssueResultDto {
  @ApiProperty() issued!: number;
  @ApiProperty() reissued!: number;
  @ApiProperty({ description: 'Asked for again without any change: date and author kept' })
  unchanged!: number;
  @ApiProperty({ type: [SkippedCardDto] }) skipped!: SkippedCardDto[];
}
