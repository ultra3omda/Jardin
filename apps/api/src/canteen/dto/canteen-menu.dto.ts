import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

import { PageDto, PageQueryDto } from '../../student-health/shared/list-page';
import { IsCalendarDay, MayBeLeftOut } from '../../student-health/shared/request-fields';

const MAX_DISHES = 20;

/** Dishes of the catalogue served that day. A change that leaves them out keeps them. */
const DishIds = (): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ type: [String] }),
    MayBeLeftOut(),
    IsArray(),
    ArrayMaxSize(MAX_DISHES),
    ArrayUnique(),
    IsString({ each: true }),
  );

export class CreateCanteenMenuDto {
  @ApiProperty({ example: '2026-05-30' }) @IsCalendarDay() date!: string;
  @DishIds() dishIds?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) starter?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) main?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) dessert?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) vegetarian?: string;
}

export class UpdateCanteenMenuDto {
  @DishIds() dishIds?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) starter?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) main?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) dessert?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) vegetarian?: string;
}

export class ListCanteenMenusQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ example: '2026-05-25' }) @IsOptional() @IsCalendarDay() from?: string;
  @ApiPropertyOptional({ example: '2026-05-31' }) @IsOptional() @IsCalendarDay() to?: string;
}

export class MenuDishDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: [String] }) allergens!: string[];
}

export class CanteenMenuResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() date!: string;
  @ApiPropertyOptional() starter?: string | null;
  @ApiPropertyOptional() main?: string | null;
  @ApiPropertyOptional() dessert?: string | null;
  @ApiPropertyOptional() vegetarian?: string | null;
  @ApiProperty({ type: [MenuDishDto] }) dishes!: MenuDishDto[];
  @ApiProperty({ type: [String], description: 'Allergens of all the dishes, each once' })
  allergens!: string[];

  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListCanteenMenusResponseDto extends PageDto {
  @ApiProperty({ type: [CanteenMenuResponseDto] }) items!: CanteenMenuResponseDto[];
}
