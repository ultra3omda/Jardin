import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { UserRole } from '@prisma/client';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';
import { MayBeLeftOut } from '../../student-health/shared/request-fields';

/** 8 to 40 digits, spaces or phone punctuation. */
const PHONE_PATTERN = /^[+0-9 ().-]{8,40}$/;
const PHONE_MESSAGE = 'phone must contain 8 to 40 digits/phone characters';

export class CreateTeacherDto {
  @ApiProperty({ example: 'ahmed.ben.ali@ecole.tn' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Ahmed' })
  @IsString() @MinLength(1) @MaxLength(100)
  firstName!: string;

  @ApiProperty({ example: 'Ben Ali' })
  @IsString() @MinLength(1) @MaxLength(100)
  lastName!: string;
}

export class UpdateTeacherDto {
  @ApiPropertyOptional({
    description: 'The person is signed out everywhere, and written to at the new address',
  })
  @MayBeLeftOut() @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100)
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100)
  lastName?: string;

  @ApiPropertyOptional({ example: '+216 22 345 678', nullable: true, type: String })
  @IsOptional()
  @IsString()
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phone?: string | null;

  @ApiPropertyOptional()
  @IsOptional() @IsJsonBoolean()
  isActive?: boolean;
}

export class CreateStaffDto {
  @ApiPropertyOptional({
    example: 'amel.staff@ecole.tn',
    description: 'Required, unless hasAccess is false: it is then left aside',
  })
  @ValidateIf(({ hasAccess }: CreateStaffDto) => hasAccess !== false)
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({
    default: true,
    description:
      'false for somebody who never opens Klasso: no sign-in, no mail. An address written later lets them in',
  })
  @MayBeLeftOut() @IsJsonBoolean()
  hasAccess?: boolean;

  @ApiProperty({ example: 'Amel' })
  @IsString() @MinLength(1) @MaxLength(100)
  firstName!: string;

  @ApiProperty({ example: 'Khelifi' })
  @IsString() @MinLength(1) @MaxLength(100)
  lastName!: string;
}

export class UpdateStaffDto {
  @ApiPropertyOptional({
    description: 'The person is signed out everywhere, and written to at the new address',
  })
  @MayBeLeftOut() @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100)
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100)
  lastName?: string;

  @ApiPropertyOptional({ example: '+216 22 345 678', nullable: true, type: String })
  @IsOptional()
  @IsString()
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phone?: string | null;

  @ApiPropertyOptional()
  @IsOptional() @IsJsonBoolean()
  isActive?: boolean;
}

export class CreateParentDto {
  @ApiProperty()
  @IsEmail()
  email!: string;

  @ApiProperty()
  @IsString() @MinLength(1) @MaxLength(100)
  firstName!: string;

  @ApiProperty()
  @IsString() @MinLength(1) @MaxLength(100)
  lastName!: string;

  /**
   * Contact phone. Optional at the API layer so the existing web form keeps
   * working; the mobile form makes it mandatory client-side.
   */
  @ApiPropertyOptional({ example: '+216 22 345 678' })
  @IsOptional()
  @IsString()
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phone?: string;
}

export class UpdateParentDto {
  @ApiPropertyOptional({
    description: 'The person is signed out everywhere, and written to at the new address',
  })
  @MayBeLeftOut() @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100)
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100)
  lastName?: string;

  @ApiPropertyOptional({ example: '+216 22 345 678', nullable: true, type: String })
  @IsOptional()
  @IsString()
  @Matches(PHONE_PATTERN, { message: PHONE_MESSAGE })
  phone?: string | null;

  @ApiPropertyOptional({ description: 'false closes the account, true reopens it' })
  @IsOptional() @IsJsonBoolean()
  isActive?: boolean;
}

export class StaffUserResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() email!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiPropertyOptional({ nullable: true }) phone?: string | null;
  @ApiProperty({ enum: UserRole }) role!: UserRole;
  @ApiProperty() createdAt!: Date;
  @ApiPropertyOptional({ nullable: true }) deletedAt!: Date | null;
  @ApiProperty({ description: 'False for somebody who never opens Klasso' }) hasAccess!: boolean;
  @ApiPropertyOptional({ description: 'Shown once on create', nullable: true })
  tempPassword?: string;
}

export class ListStaffResponseDto {
  @ApiProperty({ type: [StaffUserResponseDto] }) items!: StaffUserResponseDto[];
  @ApiProperty() total!: number;
}

export class SetTeacherSubjectsDto {
  @ApiProperty({
    type: [String],
    description: "Liste complète des ids de matières enseignées par l'enseignant (remplace l'existant).",
  })
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  subjectIds!: string[];
}

export class TeacherSubjectDto {
  @ApiProperty() subjectId!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ nullable: true }) emoji?: string | null;
}
