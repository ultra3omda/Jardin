import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { PageDto, PupilListQueryDto } from '../shared/list-page';
import { BlankToNull, IsCalendarDay, MayBeLeftOut } from '../shared/request-fields';

export class CreateVaccinationDto {
  @ApiProperty() @IsString() @MinLength(1) studentId!: string;
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(120) vaccineName!: string;
  @ApiProperty({ example: '2026-05-30' }) @IsCalendarDay() administeredAt!: string;
  @ApiPropertyOptional({ type: String, nullable: true, example: '2027-05-30' })
  @IsOptional()
  @BlankToNull()
  @IsCalendarDay()
  nextDueAt?: string | null;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class UpdateVaccinationDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) vaccineName?: string;
  @ApiPropertyOptional({ example: '2026-05-30' })
  @MayBeLeftOut()
  @IsCalendarDay()
  administeredAt?: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: '2027-05-30' })
  @IsOptional()
  @BlankToNull()
  @IsCalendarDay()
  nextDueAt?: string | null;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class ListVaccinationsQueryDto extends PupilListQueryDto {}

export class VaccinationResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiProperty() vaccineName!: string;
  @ApiProperty() administeredAt!: string;
  @ApiPropertyOptional() nextDueAt?: string | null;
  @ApiPropertyOptional() notes?: string | null;
  @ApiProperty() recordedById!: string;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListVaccinationsResponseDto extends PageDto {
  @ApiProperty({ type: [VaccinationResponseDto] }) items!: VaccinationResponseDto[];
}
