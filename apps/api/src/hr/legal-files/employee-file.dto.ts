import {
  type EmployeeFileNeed,
  isCnssNumber,
  isIdCardNumber,
  isRib,
  LEGAL_TEXT_LENGTHS,
  MOST_CHILDREN,
} from '@ecole-saas/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SalaryPaymentMode, TaxRegime, UserRole } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

import { IsCalendarDay } from '../../attendance/classroom/calendar-day';
import { IsJsonBoolean } from '../../common/validation/is-json-boolean';
import { PageDto, SearchPageQueryDto } from '../../student-health/shared/list-page';
import { BlankToNull, MayBeLeftOut } from '../../student-health/shared/request-fields';
import { IsLegalNumber, LegalText } from './legal-fields';

function LegalDay(): PropertyDecorator {
  return applyDecorators(
    ApiPropertyOptional({ type: String, nullable: true, example: '2024-09-01' }),
    BlankToNull(),
    IsOptional(),
    IsCalendarDay(),
  );
}

function Children(): PropertyDecorator {
  return applyDecorators(
    ApiPropertyOptional({ minimum: 0, maximum: MOST_CHILDREN }),
    MayBeLeftOut(),
    IsInt(),
    Min(0),
    Max(MOST_CHILDREN),
  );
}

/** A field that is left out stays as it is; null empties it. */
export class UpdateEmployeeFileDto {
  @ApiPropertyOptional({ nullable: true, description: 'Identity card, residence card or passport' })
  @IsOptional()
  @IsLegalNumber(isIdCardNumber, "Ce numéro de pièce d'identité n'est pas valide.")
  idCardNumber?: string | null;

  @ApiPropertyOptional({ nullable: true, description: '8 digits, or 10 with the key' })
  @IsOptional()
  @IsLegalNumber(isCnssNumber, "Ce numéro CNSS n'est pas valide : 8 chiffres, ou 10 avec la clé.")
  cnssNumber?: string | null;

  @LegalText(LEGAL_TEXT_LENGTHS.insuredName)
  insuredName?: string | null;

  @LegalDay()
  birthDate?: string | null;

  @LegalText(LEGAL_TEXT_LENGTHS.address)
  address?: string | null;

  @LegalDay()
  hireDate?: string | null;

  @LegalText(LEGAL_TEXT_LENGTHS.jobTitle)
  jobTitle?: string | null;

  @LegalText(LEGAL_TEXT_LENGTHS.category)
  category?: string | null;

  @ApiPropertyOptional()
  @MayBeLeftOut()
  @IsJsonBoolean()
  isHeadOfFamily?: boolean;

  @Children()
  dependentChildren?: number;

  @Children()
  studentChildren?: number;

  @Children()
  disabledChildren?: number;

  @LegalDay()
  familyProofsOn?: string | null;

  @ApiPropertyOptional({ enum: TaxRegime })
  @MayBeLeftOut()
  @IsEnum(TaxRegime)
  taxRegime?: TaxRegime;

  @ApiPropertyOptional({ enum: SalaryPaymentMode, nullable: true })
  @BlankToNull()
  @IsOptional()
  @IsEnum(SalaryPaymentMode)
  paymentMode?: SalaryPaymentMode | null;

  @ApiPropertyOptional({ nullable: true, description: '20 digits' })
  @IsOptional()
  @IsLegalNumber(isRib, "Ce RIB n'est pas valide : vérifiez ses 20 chiffres.")
  rib?: string | null;
}

/** Who it is, and what is left to write: no number of theirs leaves with a list. */
export class EmployeeFileSummaryDto {
  @ApiProperty() userId!: string;
  @ApiProperty() employeeName!: string;
  @ApiProperty({ description: 'False once the employee has left the school' })
  employeeActive!: boolean;
  @ApiProperty({
    description: 'False for somebody who never opens Klasso: nothing is told to them',
  })
  employeeHasAccess!: boolean;
  @ApiProperty({ enum: UserRole }) role!: UserRole;
  @ApiProperty({ type: String, nullable: true }) jobTitle!: string | null;
  @ApiProperty({ type: [String] }) missing!: EmployeeFileNeed[];
}

export class ListEmployeeFilesDto extends PageDto {
  @ApiProperty({ type: [EmployeeFileSummaryDto] }) items!: EmployeeFileSummaryDto[];
}

export class ListEmployeeFilesQueryDto extends SearchPageQueryDto {}

/** Days are written `2024-09-01`. */
export class EmployeeFileDto extends EmployeeFileSummaryDto {
  @ApiProperty({ type: String, nullable: true }) idCardNumber!: string | null;
  @ApiProperty({ type: String, nullable: true }) cnssNumber!: string | null;
  @ApiProperty({ type: String, nullable: true }) insuredName!: string | null;
  @ApiProperty({ type: String, nullable: true }) birthDate!: string | null;
  @ApiProperty({ type: String, nullable: true }) address!: string | null;
  @ApiProperty({ type: String, nullable: true }) hireDate!: string | null;
  @ApiProperty({ type: String, nullable: true }) category!: string | null;
  @ApiProperty() isHeadOfFamily!: boolean;
  @ApiProperty() dependentChildren!: number;
  @ApiProperty() studentChildren!: number;
  @ApiProperty() disabledChildren!: number;
  @ApiProperty({ type: String, nullable: true }) familyProofsOn!: string | null;
  @ApiProperty({ enum: TaxRegime }) taxRegime!: TaxRegime;
  @ApiProperty({ enum: SalaryPaymentMode, nullable: true }) paymentMode!: SalaryPaymentMode | null;
  @ApiProperty({ type: String, nullable: true }) rib!: string | null;
}
