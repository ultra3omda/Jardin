import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class AuditQueryDto {
  @ApiPropertyOptional({ description: 'Filtre sur le nom de l’action (contient)' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  action?: string;

  @ApiPropertyOptional({ description: 'Filtre exact sur la ressource' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  resource?: string;

  @ApiPropertyOptional({
    description:
      'Filtre par établissement (tenantId), y compris ce que Klasso et les commerciaux y ont fait',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  tenantId?: string;

  @ApiPropertyOptional({ description: 'Filtre par utilisateur acteur (userId)' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  userId?: string;

  @ApiPropertyOptional({ description: 'Filtre par acteur : mots de son nom ou de son adresse' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  actor?: string;

  @ApiPropertyOptional({
    enum: ['true', 'false'],
    default: 'false',
    description: 'Montre aussi les écoles de démonstration, ouvertes au public',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  includeDemo?: string;

  @ApiPropertyOptional({ description: 'Depuis ce jour (YYYY-MM-DD, à Tunis) ou cet instant' })
  @IsOptional()
  @IsISO8601({ strict: true })
  from?: string;

  @ApiPropertyOptional({ description: 'Jusqu’à ce jour compris, ou cet instant' })
  @IsOptional()
  @IsISO8601({ strict: true })
  to?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 25, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;
}

export class AuditEntryDto {
  @ApiProperty() id!: string;
  @ApiProperty() action!: string;
  @ApiProperty() resource!: string;
  @ApiPropertyOptional({ nullable: true, description: 'The school it was about' })
  tenantId!: string | null;
  @ApiPropertyOptional({ nullable: true }) tenantSlug!: string | null;
  @ApiPropertyOptional({ nullable: true }) tenantName!: string | null;
  @ApiProperty({ description: 'Done in a school of demonstration' }) isDemo!: boolean;
  @ApiPropertyOptional({ nullable: true }) userId!: string | null;
  @ApiPropertyOptional({ nullable: true }) userEmail!: string | null;
  @ApiPropertyOptional({ nullable: true }) ip!: string | null;
  @ApiProperty({ type: Object, description: 'Long lists are shortened' }) metadata!: object;
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'number' },
    description: 'How long the shortened lists were, by the way to them',
  })
  listLengths!: Record<string, number>;
  @ApiProperty() createdAt!: string;
}

export class AuditListDto {
  @ApiProperty({ type: [AuditEntryDto] }) items!: AuditEntryDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
}
