import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

/** Contracts share the storage with other private files: this is their folder. */
export const CONTRACT_KEY_PREFIX = 'contracts/';

const CONTRACT_KEY = new RegExp(`^${CONTRACT_KEY_PREFIX}[a-z0-9]+\\.pdf$`);

/** A signed contract, whose file has been sent beforehand. */
export class ContractInputDto {
  @ApiPropertyOptional({ example: 'KL-2026-0042', description: 'Référence interne du contrat.' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  reference?: string;

  @ApiProperty({
    example: 'contracts/abc123.pdf',
    description: 'La clé reçue avec le lien d’envoi (POST /commercial/contracts/upload-url).',
  })
  @IsString()
  @MaxLength(512)
  @Matches(CONTRACT_KEY)
  fileKey!: string;

  @ApiProperty({ example: 'contrat-ecole-saint-pierre.pdf', maxLength: 255 })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  fileName!: string;

  @ApiProperty({ example: '2026-05-30', description: 'Date de signature (ISO).' })
  @IsDateString()
  signedAt!: string;

  @ApiProperty({ example: '2026-06-01', description: "Début de l'engagement (ISO)." })
  @IsDateString()
  startDate!: string;

  @ApiPropertyOptional({ example: '2027-06-01', description: "Fin de l'engagement (ISO)." })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
