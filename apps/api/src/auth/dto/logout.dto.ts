import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

const REFRESH_TOKEN_MAX_LENGTH = 256;

export class LogoutDto {
  @ApiProperty({
    description:
      'Refresh token of the session to close. Holding it is the only proof required — ' +
      'no access token is needed, it has often expired by the time somebody logs out.',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(REFRESH_TOKEN_MAX_LENGTH)
  refreshToken!: string;
}
