import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Locale, TenantType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';
import { ContractInputDto } from './contract-input.dto';

/**
 * Payload sent by a COMMERCIAL (or SUPER_ADMIN) to register a signed
 * organization: it creates the tenant (PENDING_ONBOARDING), attaches the
 * contract and emails the future SCHOOL_ADMIN an invite bound to that tenant.
 */
export class CreateOrganizationDto {
  @ApiProperty({ example: 'École Saint Pierre', maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    example: 'saint-pierre',
    description: 'Slug URL-safe (lowercase, chiffres, tirets).',
    maxLength: 63,
  })
  @IsString()
  @MinLength(3)
  @MaxLength(63)
  @Matches(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/, {
    message: 'Slug invalide : lettres minuscules, chiffres et tirets uniquement',
  })
  slug!: string;

  @ApiProperty({ enum: TenantType, example: TenantType.PRIMARY_SCHOOL })
  @IsEnum(TenantType)
  type!: TenantType;

  @ApiPropertyOptional({ enum: Locale, default: Locale.fr })
  @IsOptional()
  @IsEnum(Locale)
  locale?: Locale;

  @ApiProperty({ example: 'directeur@ecole-saint-pierre.fr', maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  adminEmail!: string;

  @ApiProperty({ example: 'Jean', maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  adminFirstName!: string;

  @ApiProperty({ example: 'Dupont', maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  adminLastName!: string;

  @ApiPropertyOptional({
    type: ContractInputDto,
    description: 'Contrat signé (optionnel : il peut être rattaché plus tard).',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => ContractInputDto)
  contract?: ContractInputDto;

  @ApiPropertyOptional({
    default: true,
    description: "Si false, l'org est créée sans email Resend (lien transmis out-of-band).",
  })
  @IsOptional()
  @IsJsonBoolean()
  sendInviteEmail?: boolean;
}
