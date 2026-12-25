import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MaxLength } from 'class-validator';

import { TrimmedOrNull } from '../../common/validation/trimmed-or-null';

/** How to reach a school, and its tax id: what its invoices and receipts say of it. */
export class SchoolContactDto {
  address!: string | null;
  phone!: string | null;
  contactEmail!: string | null;
  taxId!: string | null;
}

/** A field that is left out stays as it is; an empty one is taken off the papers. */
export class UpdateSchoolContactDto {
  @ApiPropertyOptional({ example: '12 rue des Jasmins, 3000 Sfax', nullable: true })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(200, { message: "L'adresse est limitée à 200 caractères." })
  address?: string | null;

  @ApiPropertyOptional({ example: '74 000 000', nullable: true })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(40, { message: 'Le téléphone est limité à 40 caractères.' })
  phone?: string | null;

  @ApiPropertyOptional({ example: 'contact@ecole.example', nullable: true })
  @TrimmedOrNull()
  @IsOptional()
  @IsEmail({}, { message: "Cette adresse e-mail n'est pas valide." })
  @MaxLength(254)
  contactEmail?: string | null;

  @ApiPropertyOptional({ example: '1234567A/M/000', nullable: true })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(40, { message: 'Le matricule fiscal est limité à 40 caractères.' })
  taxId?: string | null;
}
