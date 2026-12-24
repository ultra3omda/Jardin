import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MealRegime } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

import { IsJsonBoolean } from '../../common/validation/is-json-boolean';
import { PageDto, PupilListQueryDto } from '../../student-health/shared/list-page';
import { MayBeLeftOut } from '../../student-health/shared/request-fields';

export class CreateMealPlanDto {
  @ApiProperty() @IsString() @MinLength(1) studentId!: string;
  @ApiPropertyOptional({ enum: MealRegime }) @IsOptional() @IsEnum(MealRegime) regime?: MealRegime;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) allergies?: string;
  @ApiPropertyOptional() @IsOptional() @IsJsonBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class UpdateMealPlanDto {
  @ApiPropertyOptional({ enum: MealRegime }) @IsOptional() @IsEnum(MealRegime) regime?: MealRegime;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) allergies?: string;
  @ApiPropertyOptional() @MayBeLeftOut() @IsJsonBoolean() active?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class ListMealPlansQueryDto extends PupilListQueryDto {}

export class MealPlanResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiProperty({ enum: MealRegime }) regime!: MealRegime;
  @ApiPropertyOptional() allergies?: string | null;
  @ApiProperty() active!: boolean;
  @ApiPropertyOptional() notes?: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListMealPlansResponseDto extends PageDto {
  @ApiProperty({ type: [MealPlanResponseDto] }) items!: MealPlanResponseDto[];
}
