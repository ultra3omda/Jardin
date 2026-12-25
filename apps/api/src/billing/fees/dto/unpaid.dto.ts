import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsIn, IsOptional, IsString } from 'class-validator';

import { IsSchoolYear } from '../../../classes/dto/class-fields';

/** The most instalments a list shows, and that one request may be about. */
export const MOST_UNPAID = 1000;

export const UNPAID_WHEN = ['late', 'upcoming'] as const;
export type UnpaidWhen = (typeof UNPAID_WHEN)[number];

export class ListUnpaidQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() classId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() studentId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() feeTypeId?: string;

  @ApiPropertyOptional({ example: '2026-2027' })
  @IsOptional()
  @IsSchoolYear()
  schoolYear?: string;

  @ApiPropertyOptional({
    enum: UNPAID_WHEN,
    description: 'What is past due, by default, or what is still to come',
  })
  @IsOptional()
  @IsIn(UNPAID_WHEN)
  when?: UnpaidWhen;
}

export class UnpaidInstallmentDto {
  @ApiProperty() installmentId!: string;
  @ApiProperty() assignmentId!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiProperty({ description: 'No longer at the school: left, graduated or deleted' })
  studentLeft!: boolean;
  @ApiProperty({ type: String, nullable: true }) classId!: string | null;
  @ApiProperty({ type: String, nullable: true }) className!: string | null;
  @ApiProperty({ description: 'The year of the fee' }) schoolYear!: string;
  @ApiProperty() feeTypeId!: string;
  @ApiProperty() feeName!: string;
  @ApiProperty() label!: string;
  @ApiProperty() dueDate!: Date;
  @ApiProperty({ description: 'What is left to pay of it' }) amount!: number;
  @ApiProperty({ description: 'The whole instalment' }) installmentAmount!: number;
  @ApiProperty({ description: 'Its day has passed, by the calendar of the school' })
  overdue!: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The invoice on which it is paid; without one, it has to be invoiced first',
  })
  invoiceId!: string | null;
}

export class InstallmentIdsDto {
  @ApiProperty({ type: [String], maxItems: MOST_UNPAID })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MOST_UNPAID)
  @IsString({ each: true })
  installmentIds!: string[];
}

export class InvoicedInstallmentsDto {
  @ApiProperty({ description: 'Invoices made: one per pupil and per due day' }) invoices!: number;
  @ApiProperty({ description: 'Instalments they hold' }) installments!: number;
  @ApiProperty({ description: 'What they come to' }) amount!: number;
  @ApiProperty({ description: 'Already invoiced, paid or taken back in the meantime' })
  skipped!: number;
}

export class SkippedPupilsDto {
  @ApiProperty({ description: 'Nothing chosen is past due and still owed' }) notDue!: number;
  @ApiProperty({ description: 'Reminded less than a day ago' }) recentlyReminded!: number;
  @ApiProperty({ description: 'No longer at the school' }) left!: number;
}

export class NamedPupilDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

/** Counted in pupils: their parents get one message for each of them. */
export class RemindersDto {
  @ApiProperty({ description: 'Pupils one parent of whom is being reached, after the answer' })
  sent!: number;
  @ApiProperty({
    description: 'Of these, those whose parents left no phone number: no SMS (0 if none is sent)',
  })
  withoutPhone!: number;
  @ApiProperty({
    type: [NamedPupilDto],
    description:
      'Beside these, those whose parents get no SMS, mail or push: they only read it if they open Klasso. They can be reminded again as soon as something gets to one of them.',
  })
  outOfReach!: NamedPupilDto[];
  @ApiProperty({
    type: [NamedPupilDto],
    description: 'Those of whom no parent has an account: there is nobody to write to',
  })
  withoutParent!: NamedPupilDto[];
  @ApiProperty({ type: SkippedPupilsDto, description: 'Pupils nobody is written to about' })
  skipped!: SkippedPupilsDto;
}
