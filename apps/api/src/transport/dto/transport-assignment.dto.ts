import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TransportDirection } from '@prisma/client';
import { IsEnum, IsOptional, IsString, MinLength } from 'class-validator';

import { PageDto, PupilListQueryDto } from '../../student-health/shared/list-page';
import { BlankToNull } from '../../student-health/shared/request-fields';

export class CreateTransportAssignmentDto {
  @ApiProperty() @IsString() @MinLength(1) studentId!: string;
  @ApiProperty() @IsString() @MinLength(1) routeId!: string;
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @BlankToNull()
  @IsString()
  stopId?: string | null;

  @ApiPropertyOptional({ enum: TransportDirection })
  @IsOptional()
  @IsEnum(TransportDirection)
  direction?: TransportDirection;
}

export class UpdateTransportAssignmentDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  @IsOptional()
  @BlankToNull()
  @IsString()
  stopId?: string | null;

  @ApiPropertyOptional({ enum: TransportDirection })
  @IsOptional()
  @IsEnum(TransportDirection)
  direction?: TransportDirection;
}

export class ListTransportAssignmentsQueryDto extends PupilListQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() routeId?: string;
}

export class TransportAssignmentResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() studentId!: string;
  @ApiProperty() studentName!: string;
  @ApiProperty() routeId!: string;
  @ApiProperty() routeName!: string;
  @ApiPropertyOptional() stopId?: string | null;
  @ApiPropertyOptional() stopName?: string | null;
  @ApiProperty({ enum: TransportDirection }) direction!: TransportDirection;
  @ApiProperty() createdAt!: string;
}

export class ListTransportAssignmentsResponseDto extends PageDto {
  @ApiProperty({ type: [TransportAssignmentResponseDto] }) items!: TransportAssignmentResponseDto[];
}
