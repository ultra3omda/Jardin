import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

import { PageDto, PageQueryDto } from '../../student-health/shared/list-page';
import { IsCalendarDay } from '../../student-health/shared/request-fields';

export class CreateCanteenMenuDto {
  @ApiProperty({ example: '2026-05-30' }) @IsCalendarDay() date!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) starter?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) main?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) dessert?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) vegetarian?: string;
}

export class UpdateCanteenMenuDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) starter?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) main?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) dessert?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(200) vegetarian?: string;
}

export class ListCanteenMenusQueryDto extends PageQueryDto {
  @ApiPropertyOptional({ example: '2026-05-25' }) @IsOptional() @IsCalendarDay() from?: string;
  @ApiPropertyOptional({ example: '2026-05-31' }) @IsOptional() @IsCalendarDay() to?: string;
}

export class CanteenMenuResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() date!: string;
  @ApiPropertyOptional() starter?: string | null;
  @ApiPropertyOptional() main?: string | null;
  @ApiPropertyOptional() dessert?: string | null;
  @ApiPropertyOptional() vegetarian?: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

export class ListCanteenMenusResponseDto extends PageDto {
  @ApiProperty({ type: [CanteenMenuResponseDto] }) items!: CanteenMenuResponseDto[];
}
