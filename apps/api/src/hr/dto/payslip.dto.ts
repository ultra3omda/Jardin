import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PayslipComponentKind } from '@prisma/client';
import { IsEnum, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

import { IsNotBlank } from '../../attendance/classroom/not-blank';
import { PageDto, SearchPageQueryDto } from '../../student-health/shared/list-page';
import { IsPayAmount } from './is-pay-amount';

export class GeneratePayslipDto {
  @ApiProperty({ description: 'Employee user id (TEACHER or STAFF)' })
  @IsString()
  userId!: string;

  @ApiProperty({ example: '2026-05', description: 'Period month (YYYY-MM)' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'period must be YYYY-MM' })
  period!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class AddPayslipComponentDto {
  @ApiProperty({ example: 'Prime de rentrée' })
  @IsString()
  @IsNotBlank('Donnez un libellé à cette ligne.')
  @MaxLength(160)
  label!: string;

  @ApiProperty({ enum: PayslipComponentKind })
  @IsEnum(PayslipComponentKind)
  kind!: PayslipComponentKind;

  @ApiProperty({ example: 150, description: 'Amount (TND, up to 3 decimals)' })
  @IsPayAmount()
  amount!: number;
}

export class CancelPayslipDto {
  @ApiProperty({ example: 'Prime de rentrée oubliée', description: 'Shown to the employee' })
  @IsString()
  @IsNotBlank("Donnez le motif de l'annulation.")
  @MaxLength(500)
  reason!: string;
}

export class ListPayslipsQueryDto extends SearchPageQueryDto {
  @ApiPropertyOptional({ description: 'Filter by employee id (admins only)' })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({ example: '2026-05' })
  @IsOptional()
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'period must be YYYY-MM' })
  period?: string;
}

export class PayslipComponentResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty({ enum: PayslipComponentKind }) kind!: PayslipComponentKind;
  @ApiProperty({ description: 'Decimal string (TND)' }) amount!: string;
}

/** A payslip that was issued then cancelled, as the employee had it. */
export class CancelledPayslipDto {
  @ApiProperty() reason!: string;
  @ApiProperty() cancelledAt!: string;
  @ApiPropertyOptional() issuedAt?: string | null;
  @ApiProperty({ description: 'Decimal string (TND)' }) baseSalary!: string;
  @ApiProperty({ description: 'Decimal string (TND)' }) grossSalary!: string;
  @ApiProperty({ description: 'Decimal string (TND)' }) totalDeductions!: string;
  @ApiProperty({ description: 'Decimal string (TND)' }) netSalary!: string;
}

/** The days a contract covers of a month it does not cover whole. */
export class PartialMonthDto {
  @ApiProperty({ example: '2026-11-24' }) firstDay!: string;
  @ApiProperty({ example: '2026-11-30' }) lastDay!: string;
}

/** A salary that changed during the month of a payslip. */
export class SalaryChangeDto {
  @ApiProperty({ example: '2026-11-16' }) effectiveOn!: string;
  @ApiProperty({ description: 'The salary before that day. Decimal string (TND)' }) before!: string;
}

/** What the month of somebody paid by the hour was worked out from. */
export class HourlyPayDto {
  @ApiProperty({ description: 'For an hour. Decimal string (TND)' }) rate!: string;
  @ApiProperty({ description: 'The hours signed for' }) weeklyHours!: number;
  @ApiProperty({ example: '86.67', description: 'Those of an average month' })
  monthlyHours!: string;
}

export const PAYSLIP_STATES = ['DRAFT', 'ISSUED', 'CANCELLED'] as const;
export type PayslipState = (typeof PAYSLIP_STATES)[number];

export class PayslipResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() userId!: string;
  @ApiProperty() employeeName!: string;
  @ApiProperty({ description: 'False once the employee has left the school' })
  employeeActive!: boolean;
  @ApiProperty({
    description: 'False for somebody who never opens Klasso: nothing is told to them',
  })
  employeeHasAccess!: boolean;
  @ApiProperty() period!: string;
  @ApiProperty({ description: 'Decimal string (TND)' }) baseSalary!: string;
  @ApiProperty({ description: 'Decimal string (TND)' }) grossSalary!: string;
  @ApiProperty({ description: 'Decimal string (TND)' }) totalDeductions!: string;
  @ApiProperty({ description: 'Decimal string (TND)' }) netSalary!: string;
  @ApiProperty() currency!: string;
  @ApiProperty({ enum: PAYSLIP_STATES }) status!: PayslipState;
  @ApiPropertyOptional() issuedAt?: string | null;
  @ApiPropertyOptional({ description: 'For the direction only' }) notes?: string | null;
  @ApiProperty({ type: [PayslipComponentResponseDto] }) components!: PayslipComponentResponseDto[];
  @ApiPropertyOptional({
    type: PartialMonthDto,
    nullable: true,
    description:
      'Given with a single draft whose contract does not cover the whole month: the base salary is that of a full month',
  })
  partialMonth?: PartialMonthDto | null;
  @ApiPropertyOptional({
    type: SalaryChangeDto,
    nullable: true,
    description:
      'Given with a single draft whose salary changed during the month: it starts from the new one',
  })
  salaryChange?: SalaryChangeDto | null;
  @ApiPropertyOptional({
    type: HourlyPayDto,
    nullable: true,
    description: 'Given with a single draft paid by the hour: the hours really done are to check',
  })
  hourlyPay?: HourlyPayDto | null;
  @ApiPropertyOptional({
    type: [CancelledPayslipDto],
    description: 'Given with a single payslip: what was issued before it for the same month',
  })
  cancelledVersions?: CancelledPayslipDto[];
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListPayslipsResponseDto extends PageDto {
  @ApiProperty({ type: [PayslipResponseDto] }) items!: PayslipResponseDto[];
}
