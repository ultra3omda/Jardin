import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class GenerateBulletinDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  studentId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  gradePeriodId!: string;
}

export class BulletinResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() gradePeriodId!: string;
  @ApiProperty() generatedAt!: Date;
  @ApiProperty() generatedById!: string;
  @ApiPropertyOptional() pdfUrl?: string | null;
}

/** One generated bulletin available for download (parent view). */
export interface ChildBulletinEntryDto {
  gradePeriodId: string;
  gradePeriodName: string;
  schoolYear: string;
  /** The class printed on the card: the one of that term. Null when the card cannot be read. */
  className: string | null;
  generatedAt: string;
}

/** A parent's child with the list of its officially generated bulletins. */
export interface ChildBulletinsDto {
  studentId: string;
  studentName: string;
  className: string;
  bulletins: ChildBulletinEntryDto[];
}
