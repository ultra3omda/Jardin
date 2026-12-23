import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class StudentDirectoryQueryDto {
  @ApiPropertyOptional({ maxLength: 40, description: 'Only the pupils attached to this class' })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  classId?: string;

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Words of the name, in any order; accents and case are ignored',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

/**
 * What a picker or a class roster needs, and nothing more: medical notes,
 * address and parent data must never be added here, every role reads it.
 */
export class StudentDirectoryEntryDto {
  @ApiProperty() id!: string;
  @ApiProperty() firstName!: string;
  @ApiProperty() lastName!: string;
  @ApiProperty({ type: String, nullable: true }) classId!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Name of the class, or the free-text class of a pupil not attached to one',
  })
  className!: string | null;
  @ApiProperty({ type: String, nullable: true }) photoUrl!: string | null;
}

export class StudentDirectoryResponseDto {
  @ApiProperty({ type: [StudentDirectoryEntryDto] }) items!: StudentDirectoryEntryDto[];
  @ApiProperty({ description: 'Number of entries in `items`' }) total!: number;
  @ApiPropertyOptional({
    description: 'Present and true when the safety limit was reached: `items` is incomplete',
  })
  truncated?: boolean;
}
