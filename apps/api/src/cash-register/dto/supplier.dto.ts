import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

import { IsNotBlank } from '../../attendance/classroom/not-blank';
import { TrimmedOrNull } from '../../common/validation/trimmed-or-null';
import { MayBeLeftOut } from '../../student-health/shared/request-fields';

const NO_NAME = 'Donnez le nom du fournisseur.';

class SupplierContactDto {
  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 60 })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  phone?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 200 })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  email?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 60, description: 'Tax id' })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  taxId?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 1000 })
  @TrimmedOrNull()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class CreateSupplierDto extends SupplierContactDto {
  @ApiProperty({ example: 'Papeterie Centrale', maxLength: 160 })
  @IsString()
  @IsNotBlank(NO_NAME)
  @MaxLength(160)
  name!: string;
}

export class UpdateSupplierDto extends SupplierContactDto {
  @ApiPropertyOptional({ maxLength: 160 })
  @MayBeLeftOut()
  @IsString()
  @IsNotBlank(NO_NAME)
  @MaxLength(160)
  name?: string;
}

export class SupplierDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) phone!: string | null;
  @ApiProperty({ type: String, nullable: true }) email!: string | null;
  @ApiProperty({ type: String, nullable: true }) taxId!: string | null;
  @ApiProperty({ type: String, nullable: true }) notes!: string | null;
  @ApiProperty({ description: 'Expenses that name them, and still will once they are deleted' })
  expenseCount!: number;
}
