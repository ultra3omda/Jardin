import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

const MAX_PAGE_SIZE = 100;
const DEFAULT_PAGE_SIZE = 25;
/** What a client that asks for no page receives, as before pages existed. */
const UNPAGED_SIZE = 500;

export class PageQueryDto {
  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAGE_SIZE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  pageSize?: number;
}

export class SearchPageQueryDto extends PageQueryDto {
  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Words of the name, in any order; accents and case are ignored',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

/** A list of entries that each belong to a pupil. */
export class PupilListQueryDto extends SearchPageQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() studentId?: string;
}

/** The part every paginated answer shares, next to its `items`. */
export class PageDto {
  @ApiProperty({ description: 'Number of entries over all the pages' }) total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
}

interface Page {
  page: number;
  pageSize: number;
  skip: number;
}

export function pageOf(query: PageQueryDto): Page {
  const isPaged = query.page !== undefined || query.pageSize !== undefined;
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? (isPaged ? DEFAULT_PAGE_SIZE : UNPAGED_SIZE);
  return { page, pageSize, skip: (page - 1) * pageSize };
}
