import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { IsCalendarDay } from '../../../attendance/classroom/calendar-day';
import { IsSchoolYear, Trimmed } from '../../../classes/dto/class-fields';
import { IsAmount } from '../../../common/validation/is-amount';
import { IsJsonBoolean } from '../../../common/validation/is-json-boolean';
import { MayBeLeftOut } from '../../../student-health/shared/request-fields';

const LEVEL_LENGTH = 40;
const MOST_INSTALMENTS = 12;
/** More than any level has: the site names every pupil it showed. */
const MOST_PUPILS = 3000;

/** A fee, for the pupils of one class or of all the classes of a level, or for some of them. */
export class AssignFeeDto {
  @ApiProperty() @IsString() feeTypeId!: string;

  @ApiPropertyOptional({ description: 'The class, of the year of the fee. Or a level.' })
  @IsOptional()
  @IsString()
  classId?: string;

  @ApiPropertyOptional({ description: 'The level written on the classes, whatever its capitals' })
  @IsOptional()
  @Trimmed()
  @IsString()
  @MaxLength(LEVEL_LENGTH)
  level?: string;

  @ApiPropertyOptional({
    type: [String],
    maxItems: MOST_PUPILS,
    description: 'Only these pupils of the class or of the level; all of them when absent',
  })
  // An empty list or a null is a mistake, never the whole class.
  @MayBeLeftOut()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MOST_PUPILS)
  @IsString({ each: true })
  studentIds?: string[];

  @ApiPropertyOptional({
    deprecated: true,
    description: 'The year is the one of the fee: another one is refused',
  })
  @IsOptional()
  @IsSchoolYear()
  schoolYear?: string;

  @ApiPropertyOptional({
    description:
      'Per month or per quarter when the fee comes back that often. The price of the catalogue when absent; zero is a scholarship.',
  })
  @IsOptional()
  @IsAmount({ orZero: true })
  amount?: number;

  @ApiPropertyOptional({
    description: 'To collect at registration: the first instalment, due the same day',
  })
  @IsOptional()
  @IsAmount({ orZero: true })
  advanceAmount?: number;

  @ApiProperty({
    minimum: 1,
    maximum: MOST_INSTALMENTS,
    description: 'Months or quarters for a fee that comes back, else the parts it is split in',
  })
  @IsInt()
  @Min(1)
  @Max(MOST_INSTALMENTS)
  installments!: number;

  @ApiPropertyOptional({
    example: '2026-10-05',
    description: 'By default the 5th of this month, or of the next one when it has passed',
  })
  @IsOptional()
  @IsCalendarDay()
  firstDueDate?: string;

  @ApiPropertyOptional({
    description: 'Gives the fee again to those from whom it was taken back',
  })
  @IsOptional()
  @IsJsonBoolean()
  reassignCancelled?: boolean;
}

/** A pupil, as a list of names shows them. */
export class FeePupilDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) className!: string | null;
}

export class PlannedInstallmentDto {
  @ApiProperty() label!: string;
  @ApiProperty({ example: '2026-10-05' }) dueDate!: string;
  @ApiProperty() amount!: number;
}

export class FeeScheduleDto {
  @ApiProperty() total!: number;
  @ApiProperty({ type: [PlannedInstallmentDto] }) installments!: PlannedInstallmentDto[];
}

/** What would happen, before anything is written. */
export class FeeAssignmentPreviewDto {
  @ApiProperty({ type: [FeePupilDto], description: 'Those who would owe the fee' })
  students!: FeePupilDto[];

  @ApiProperty({ description: 'Those who have it already, and keep what they owe' })
  alreadyAssigned!: number;

  @ApiProperty({
    type: [FeePupilDto],
    description: 'Those from whom it was taken back: left out unless `reassignCancelled` is sent',
  })
  cancelledBefore!: FeePupilDto[];

  @ApiProperty({ type: FeeScheduleDto }) perStudent!: FeeScheduleDto;
}

export class AssignedFeeDto {
  @ApiProperty({ description: 'Pupils who owe the fee from now on' }) created!: number;
  @ApiProperty({ description: 'Those who had it already' }) skipped!: number;
  @ApiProperty({ description: 'Those left out because it was taken back from them' })
  cancelled!: number;
  @ApiProperty({ description: 'Pupils of the class or of the level' }) total!: number;
  @ApiProperty({ description: 'What each of them owes' }) amountPerStudent!: number;
}
