import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

import {
  SCHOOL_ACCOUNT_ROLES,
  type SchoolAccountRole,
} from '../../users/accounts/school-account.roles';

export class PersonaInput {
  /** Neither a director, who is invited, nor an account of the platform. */
  @ApiProperty({ enum: SCHOOL_ACCOUNT_ROLES })
  @IsIn(SCHOOL_ACCOUNT_ROLES)
  role!: SchoolAccountRole;

  @ApiProperty({ maxLength: 254 })
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  firstName!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  lastName!: string;
}

export class SeedPersonasDto {
  @ApiProperty({ type: [PersonaInput], description: 'Initial teacher/parent/staff accounts' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => PersonaInput)
  personas!: PersonaInput[];
}

export class SeededPersonaDto {
  @ApiProperty() email!: string;
  @ApiProperty({ enum: UserRole }) role!: UserRole;
}

export class SeedPersonasResponseDto {
  @ApiProperty({
    type: [SeededPersonaDto],
    description: 'Accounts opened. Each person receives a link to choose a password.',
  })
  created!: SeededPersonaDto[];
  @ApiProperty({ description: 'Emails skipped because already present in the tenant' })
  skipped!: string[];
}
