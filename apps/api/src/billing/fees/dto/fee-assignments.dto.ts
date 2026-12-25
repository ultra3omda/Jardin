import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FeeAssignmentStatus } from '@prisma/client';
import { Transform, type TransformFnParams } from 'class-transformer';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

import { IsSchoolYear } from '../../../classes/dto/class-fields';
import { IsAmount } from '../../../common/validation/is-amount';
import { IsJsonBoolean } from '../../../common/validation/is-json-boolean';
import { PageDto, SearchPageQueryDto } from '../../../student-health/shared/list-page';

export class ListFeeAssignmentsQueryDto extends SearchPageQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() classId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() feeTypeId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() studentId?: string;

  @ApiPropertyOptional({ example: '2026-2027' })
  @IsOptional()
  @IsSchoolYear()
  schoolYear?: string;

  @ApiPropertyOptional({ description: 'Those that were taken back, instead of the others' })
  @IsOptional()
  @Transform(
    ({ obj }: TransformFnParams) => String((obj as { cancelled?: unknown }).cancelled) === 'true',
  )
  @IsBoolean()
  cancelled?: boolean;
}

export class ChangeFeeAssignmentDto {
  @ApiProperty({ description: 'What the pupil owes for the whole fee; zero for a scholarship' })
  @IsAmount({ orZero: true })
  totalAmount!: number;
}

export class TakeFeeBackDto {
  @ApiPropertyOptional({
    description: 'Cancels the invoices it is on as well. Without it, an invoiced fee is refused.',
  })
  @IsOptional()
  @IsJsonBoolean()
  withInvoices?: boolean;
}

export class FeeTakenBackDto {
  @ApiProperty({ description: 'How many invoices were cancelled with it' }) invoices!: number;
  @ApiProperty({
    description: 'What these invoices held of other fees: still due, and to be invoiced again',
  })
  leftToInvoice!: number;
  @ApiProperty({ description: 'The part of it whose day is past' }) lateToInvoice!: number;
}

export class FeeInstallmentDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ example: '2026-10-05' }) dueDate!: string;
  @ApiProperty() amount!: number;
  @ApiProperty({ description: 'What is left to pay of it' }) left!: number;
  @ApiProperty({ type: String, nullable: true, description: 'The invoice it is on' })
  invoiceId!: string | null;
}

export class FeeAssignmentDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiProperty({ description: 'No longer at the school: left, graduated or deleted' })
  studentLeft!: boolean;
  @ApiProperty({ type: String, nullable: true }) classId!: string | null;
  @ApiProperty({ type: String, nullable: true }) className!: string | null;
  @ApiProperty() feeTypeId!: string;
  @ApiProperty() feeName!: string;
  @ApiProperty() schoolYear!: string;
  @ApiProperty({ enum: FeeAssignmentStatus, description: 'As the payments received make it' })
  status!: FeeAssignmentStatus;
  @ApiProperty() totalAmount!: number;
  @ApiProperty() paidAmount!: number;
  @ApiProperty({ description: 'What is left to pay' }) balance!: number;
  @ApiProperty({
    description:
      'An advance taken off the instalments before it became one of them: nobody is asked for it',
  })
  untrackedAdvance!: number;
  @ApiProperty({ type: [FeeInstallmentDto] }) installments!: FeeInstallmentDto[];
}

export class ListFeeAssignmentsResponseDto extends PageDto {
  @ApiProperty({ type: [FeeAssignmentDto] }) items!: FeeAssignmentDto[];
}
