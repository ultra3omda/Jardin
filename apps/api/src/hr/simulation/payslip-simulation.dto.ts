import { type EmployerNeed, MOST_CHILDREN, type PayslipWarning } from '@ecole-saas/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PayslipComponentKind, TaxRegime } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, Matches, Max, Min } from 'class-validator';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';
import { IsPayAmount } from '../dto/is-pay-amount';

function AddedPay(description: string): PropertyDecorator {
  return applyDecorators(ApiPropertyOptional({ description }), IsOptional(), IsPayAmount());
}

function Children(): PropertyDecorator {
  return applyDecorators(
    ApiPropertyOptional({ minimum: 0, maximum: MOST_CHILDREN, default: 0 }),
    IsOptional(),
    IsInt(),
    Min(0),
    Max(MOST_CHILDREN),
  );
}

/** A whole month at one salary. Nothing of it is kept. */
export class SimulatePayslipDto {
  @ApiProperty({ example: '2027-01', description: 'Month of the pay (YYYY-MM)' })
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'period must be YYYY-MM' })
  period!: string;

  @ApiPropertyOptional({
    default: false,
    description: 'The tax follows the day of the payment, not the month that was worked',
  })
  @IsOptional()
  @IsJsonBoolean()
  isPaidNextMonth?: boolean;

  @ApiProperty({ example: 1500, description: 'Gross salary of the month (TND, 3 decimals)' })
  @IsPayAmount()
  monthlySalary!: number;

  @AddedPay('Paid every month, contributory and taxable')
  allowances?: number;

  @AddedPay('Paid once in a while, contributory and taxable: a thirteenth month')
  exceptionalPay?: number;

  @AddedPay('Neither contributory nor taxable')
  exemptPay?: number;

  @ApiProperty()
  @IsJsonBoolean()
  isHeadOfFamily!: boolean;

  @Children() dependentChildren?: number;
  @Children() studentChildren?: number;
  @Children() disabledChildren?: number;

  @ApiProperty({ enum: TaxRegime })
  @IsEnum(TaxRegime)
  taxRegime!: TaxRegime;

  @ApiProperty({ description: 'Whether the CNSS is owed on this pay' })
  @IsJsonBoolean()
  isCnssLiable!: boolean;
}

/** A line that the employer owes on top of the pay. */
export class SimulatedChargeDto {
  @ApiProperty({ example: 'CNSS_EMPLOYER' }) code!: string;
  @ApiProperty({ description: 'What it is worked out from. Decimal string (TND)' }) base!: string;
  @ApiProperty({ type: Number, nullable: true, description: 'In ten-thousandths: 918 for 9.18 %' })
  rate!: number | null;
  @ApiProperty({ description: 'Decimal string (TND)' }) amount!: string;
}

export class SimulatedLineDto extends SimulatedChargeDto {
  @ApiProperty({ enum: PayslipComponentKind }) kind!: PayslipComponentKind;
}

export class PayslipSimulationDto {
  @ApiProperty({ example: '2027.1' }) rulesVersion!: string;
  @ApiProperty({ example: '2027-01' }) period!: string;
  @ApiProperty({ example: '2027-01-31', description: 'The pay day of the school, or the last one' })
  paymentDay!: string;
  @ApiProperty({ type: [SimulatedLineDto] }) lines!: SimulatedLineDto[];
  @ApiProperty({ description: 'Decimal string (TND)' }) gross!: string;
  @ApiProperty({ description: 'Decimal string (TND)' }) deductions!: string;
  @ApiProperty({ description: 'Decimal string (TND)' }) net!: string;
  @ApiProperty({ type: [SimulatedChargeDto] }) employerLines!: SimulatedChargeDto[];
  @ApiProperty({ description: 'The gross and the charges. Decimal string (TND)' })
  employerCost!: string;
  @ApiProperty({ type: [String] }) warnings!: PayslipWarning[];
  @ApiProperty({
    type: [String],
    description: 'What the school has not said, and changes the cost',
  })
  missing!: EmployerNeed[];
}
