import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, MaxLength } from 'class-validator';

import { InviteSummaryDto } from './tenant-response.dto';

const EMAIL_MAX_LENGTH = 254;

export class ResendInviteDto {
  @ApiPropertyOptional({
    example: 'directrice@ecole-saint-pierre.tn',
    description: 'Another address, when the first one was wrong. The same one when left out.',
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(EMAIL_MAX_LENGTH)
  email?: string;
}

export class InviteDirectorDto {
  @ApiProperty({ example: 'directrice@ecole-saint-pierre.tn' })
  @IsEmail()
  @MaxLength(EMAIL_MAX_LENGTH)
  email!: string;
}

export class SentInviteDto extends InviteSummaryDto {
  @ApiProperty({ description: 'The only address that may answer.' })
  invitedEmail!: string;

  @ApiProperty({ description: 'False when the link has to be given by hand.' })
  emailSent!: boolean;
}
