import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ContractEndReason,
  ContractStatus,
  ContractType,
  FixedTermReason,
  PayBasis,
} from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

import { IsCalendarDay, IsCalendarDayOrTime } from '../../attendance/classroom/calendar-day';
import { PageDto, SearchPageQueryDto } from '../../student-health/shared/list-page';
import { MayBeLeftOut } from '../../student-health/shared/request-fields';
import { IsPayAmount } from './is-pay-amount';

/** What the law asks of a contract, when it is signed or corrected. */
class LegalTermsDto {
  @ApiPropertyOptional({
    enum: PayBasis,
    description: 'What the base salary is: MONTHLY if left out',
  })
  @MayBeLeftOut()
  @IsEnum(PayBasis)
  payBasis?: PayBasis;

  @ApiPropertyOptional({
    enum: FixedTermReason,
    nullable: true,
    description: 'The case in which the law allows a fixed term. Kept for a CDD only',
  })
  @IsOptional()
  @IsEnum(FixedTermReason)
  fixedTermReason?: FixedTermReason | null;

  @ApiPropertyOptional({
    example: '2027-02-28',
    nullable: true,
    description: 'Last day of the trial period: six months at most, never in a CDD',
  })
  @IsOptional()
  @IsCalendarDay()
  trialEndDate?: string | null;

  @ApiPropertyOptional({
    example: '2027-08-31',
    nullable: true,
    description: 'Last day of its renewal, as long as the trial period at most',
  })
  @IsOptional()
  @IsCalendarDay()
  trialRenewedUntil?: string | null;
}

export class CreateEmploymentContractDto extends LegalTermsDto {
  @ApiProperty({ description: 'Employee user id (TEACHER or STAFF)' })
  @IsString()
  userId!: string;

  @ApiProperty({ enum: ContractType })
  @IsEnum(ContractType)
  type!: ContractType;

  @ApiProperty({ example: '2026-09-01' })
  @IsCalendarDayOrTime()
  startDate!: string;

  @ApiPropertyOptional({ example: '2027-08-31' })
  @IsOptional()
  @IsCalendarDayOrTime()
  endDate?: string | null;

  @ApiProperty({ example: 2200.5, description: 'Base salary (TND, up to 3 decimals)' })
  @IsPayAmount()
  baseSalary!: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 80 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(80)
  weeklyHours?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

/**
 * A field that is left out stays as it is; null empties the end, the hours and the notes. A
 * contract is ended through its own route, or by its end.
 */
export class UpdateEmploymentContractDto extends LegalTermsDto {
  @ApiPropertyOptional({
    example: '2027-01-31',
    nullable: true,
    description: 'Corrects the last day worked; null makes the contract run again',
  })
  @IsOptional()
  @IsCalendarDay()
  endedOn?: string | null;

  @ApiPropertyOptional({ enum: ContractEndReason, nullable: true })
  @IsOptional()
  @IsEnum(ContractEndReason)
  endReason?: ContractEndReason | null;

  @ApiPropertyOptional({ enum: ContractType })
  @MayBeLeftOut()
  @IsEnum(ContractType)
  type?: ContractType;

  @ApiPropertyOptional({ example: '2026-09-01' })
  @MayBeLeftOut()
  @IsCalendarDayOrTime()
  startDate?: string;

  @ApiPropertyOptional({ example: '2027-08-31', nullable: true })
  @IsOptional()
  @IsCalendarDayOrTime()
  endDate?: string | null;

  @ApiPropertyOptional({ example: 2400, description: 'Corrects the salary of its first day' })
  @MayBeLeftOut()
  @IsPayAmount()
  baseSalary?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 80, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(80)
  weeklyHours?: number | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

/** Why a contract ends, and its last day. Left out, it ends today. */
export class EndContractDto {
  @ApiPropertyOptional({ example: '2027-01-31', description: 'May be a day to come' })
  @MayBeLeftOut()
  @IsCalendarDay()
  endedOn?: string;

  @ApiPropertyOptional({ enum: ContractEndReason })
  @MayBeLeftOut()
  @IsEnum(ContractEndReason)
  endReason?: ContractEndReason;
}

/** A salary from a day on. The same day sent again corrects its amount. */
export class ChangeSalaryDto {
  @ApiProperty({ example: '2027-01-01', description: 'After the first day of the contract' })
  @IsCalendarDay()
  effectiveOn!: string;

  @ApiProperty({ example: 2400, description: 'Base salary (TND, up to 3 decimals)' })
  @IsPayAmount()
  baseSalary!: number;
}

export class ListContractsQueryDto extends SearchPageQueryDto {
  @ApiPropertyOptional({ description: 'Filter by employee user id' })
  @IsOptional()
  @IsString()
  userId?: string;

  @ApiPropertyOptional({ enum: ContractStatus })
  @IsOptional()
  @IsEnum(ContractStatus)
  status?: ContractStatus;

  @ApiPropertyOptional({ description: 'Those whose trial period or term ends within 30 days' })
  @IsOptional()
  @Transform(({ obj }: { obj: { dueSoon?: unknown } }) => String(obj.dueSoon) === 'true')
  @IsBoolean()
  dueSoon?: boolean;
}

export class SalaryStepDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: '2027-01-01' }) effectiveOn!: string;
  @ApiProperty({ description: 'Decimal string (TND)' }) baseSalary!: string;
}

export class EmploymentContractResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() userId!: string;
  @ApiProperty() employeeName!: string;
  @ApiProperty({ description: 'False once the employee has left the school' })
  employeeActive!: boolean;
  @ApiProperty({
    description: 'False for somebody who never opens Klasso: nothing is told to them',
  })
  employeeHasAccess!: boolean;
  @ApiProperty({ enum: ContractType }) type!: ContractType;
  @ApiProperty({ enum: ContractStatus }) status!: ContractStatus;
  @ApiProperty({ description: 'Midnight in UTC of the day at the school' }) startDate!: string;
  @ApiPropertyOptional({ description: 'The term that was signed' }) endDate?: string | null;
  @ApiProperty({ description: 'The salary of its first day. Decimal string (TND)' })
  baseSalary!: string;
  @ApiProperty({
    type: [SalaryStepDto],
    description: 'Each change of salary, the oldest first. An employee is not told those to come',
  })
  salarySteps!: SalaryStepDto[];
  @ApiProperty() currency!: string;
  @ApiProperty({ enum: PayBasis, description: 'What the salaries are: for a month or an hour' })
  payBasis!: PayBasis;
  @ApiPropertyOptional() weeklyHours?: number | null;
  @ApiPropertyOptional({ enum: FixedTermReason }) fixedTermReason?: FixedTermReason | null;
  @ApiPropertyOptional({ example: '2027-02-28' }) trialEndDate?: string | null;
  @ApiPropertyOptional({ example: '2027-08-31' }) trialRenewedUntil?: string | null;
  @ApiPropertyOptional({
    example: '2027-01-31',
    description: 'The last day worked. An employee is not told of one to come',
  })
  endedOn?: string | null;
  @ApiPropertyOptional({ enum: ContractEndReason }) endReason?: ContractEndReason | null;
  @ApiPropertyOptional({ description: 'For the direction only' }) notes?: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListContractsResponseDto extends PageDto {
  @ApiProperty({ type: [EmploymentContractResponseDto] })
  items!: EmploymentContractResponseDto[];
}
