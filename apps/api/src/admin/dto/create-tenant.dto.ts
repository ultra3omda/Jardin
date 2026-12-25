import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Locale, TenantType } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';
import { MayBeLeftOut } from '../../student-health/shared/request-fields';
import { IsHexColor } from '../../tenant-brand/validators/hex-color.validator';

export class CreateTenantDto {
  @ApiProperty({ example: 'École Saint Pierre', maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    example: 'saint-pierre',
    description: 'Slug URL-safe (lowercase, digits, hyphens). Path /t/<slug>/ + futur <slug>.klasso.tn',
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
    example: '#0b7375',
    description: 'Couleur primaire HEX optionnelle pour pré-brand (fallback DEFAULT_BRAND).',
  })
  @MayBeLeftOut()
  @IsHexColor()
  primaryColor?: string;

  @ApiPropertyOptional({ example: '#095e60', description: 'Couleur primaire (hover) HEX.' })
  @MayBeLeftOut()
  @IsHexColor()
  primaryHover?: string;

  @ApiPropertyOptional({ example: '#f2f7f8', description: 'Couleur secondaire HEX.' })
  @MayBeLeftOut()
  @IsHexColor()
  secondaryColor?: string;

  @ApiPropertyOptional({ example: '#0b7375', description: 'Couleur d’en-tête des emails HEX.' })
  @MayBeLeftOut()
  @IsHexColor()
  emailHeaderColor?: string;

  @ApiPropertyOptional({
    description: 'URL du logo (bucket R2 public). Stockée telle quelle dans le brand.',
    maxLength: 512,
  })
  @IsOptional()
  @IsUrl({ require_protocol: true })
  @MaxLength(512)
  logoUrl?: string;

  @ApiPropertyOptional({
    default: true,
    description: 'Si false, tenant créé sans email Resend (super_admin transmet le lien out-of-band).',
  })
  @IsOptional()
  @IsJsonBoolean()
  sendInviteEmail?: boolean;
}
