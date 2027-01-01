import {
  type EmployerNeed,
  HIGHEST_WORK_ACCIDENT_RATE,
  isCnssNumber,
  isCnssOperationCode,
  LAST_PAY_DAY,
  LEGAL_TEXT_LENGTHS,
} from '@ecole-saas/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';
import { BlankToNull } from '../../student-health/shared/request-fields';
import { IsLegalNumber, LegalText } from './legal-fields';

/** The two weekly regimes of the labour code. */
const WEEKLY_REGIMES = [40, 48];

function YesOrNo(): PropertyDecorator {
  return applyDecorators(
    ApiPropertyOptional({ type: Boolean, nullable: true }),
    IsOptional(),
    IsJsonBoolean(),
  );
}

/** A field that is left out stays as it is; null empties it. */
export class UpdateEmployerProfileDto {
  @LegalText(LEGAL_TEXT_LENGTHS.legalName)
  legalName?: string | null;

  @LegalText(LEGAL_TEXT_LENGTHS.legalRepresentative)
  legalRepresentative?: string | null;

  @ApiPropertyOptional({ nullable: true, description: '8 digits, or 10 with the key' })
  @IsOptional()
  @IsLegalNumber(isCnssNumber, "Ce numéro CNSS n'est pas valide : 8 chiffres, ou 10 avec la clé.")
  cnssNumber?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Up to 4 digits' })
  @IsOptional()
  @IsLegalNumber(isCnssOperationCode, "Ce code d'exploitation n'est pas valide : 4 chiffres.")
  cnssOperationCode?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    minimum: 0,
    maximum: HIGHEST_WORK_ACCIDENT_RATE,
    description: 'In ten-thousandths: 50 for 0.5 %',
  })
  @BlankToNull()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(HIGHEST_WORK_ACCIDENT_RATE)
  workAccidentRate?: number | null;

  @ApiPropertyOptional({ nullable: true, enum: WEEKLY_REGIMES })
  @BlankToNull()
  @IsOptional()
  @IsIn(WEEKLY_REGIMES)
  weeklyHours?: number | null;

  @LegalText(LEGAL_TEXT_LENGTHS.sectorAgreement)
  sectorAgreement?: string | null;

  @YesOrNo()
  owesTrainingTax?: boolean | null;

  @YesOrNo()
  owesHousingFund?: boolean | null;

  @ApiPropertyOptional({ nullable: true, minimum: 1, maximum: LAST_PAY_DAY })
  @BlankToNull()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(LAST_PAY_DAY)
  payDay?: number | null;
}

export class EmployerProfileDto {
  @ApiProperty({ type: String, nullable: true }) legalName!: string | null;
  @ApiProperty({ type: String, nullable: true }) legalRepresentative!: string | null;
  @ApiProperty({ type: String, nullable: true }) cnssNumber!: string | null;
  @ApiProperty({ type: String, nullable: true }) cnssOperationCode!: string | null;
  @ApiProperty({ type: Number, nullable: true }) workAccidentRate!: number | null;
  @ApiProperty({ type: Number, nullable: true }) weeklyHours!: number | null;
  @ApiProperty({ type: String, nullable: true }) sectorAgreement!: string | null;
  @ApiProperty({ type: Boolean, nullable: true }) owesTrainingTax!: boolean | null;
  @ApiProperty({ type: Boolean, nullable: true }) owesHousingFund!: boolean | null;
  @ApiProperty({ type: Number, nullable: true }) payDay!: number | null;
  @ApiProperty({ type: [String], description: 'What its payslips cannot be worked out without' })
  missing!: EmployerNeed[];
}
