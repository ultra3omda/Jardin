import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class LookupInviteDto {
  @ApiProperty({
    description: 'The token of the invitation link. In the body: an address ends up in logs.',
    minLength: 20,
    maxLength: 256,
  })
  @IsString()
  @Length(20, 256)
  token!: string;
}
