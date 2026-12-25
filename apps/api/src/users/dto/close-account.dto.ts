import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class CloseAccountDto {
  @ApiProperty({ description: 'Current password: an open session is not enough.' })
  @IsString()
  @Length(1, 128)
  currentPassword!: string;
}
