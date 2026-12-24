import { ApiPropertyOptional } from '@nestjs/swagger';
import { Locale } from '@prisma/client';
import { IsEnum, IsString, MaxLength } from 'class-validator';

import { IsNotBlank } from '../../attendance/classroom/not-blank';
import { MayBeLeftOut } from '../../student-health/shared/request-fields';

const NAME_MAX_LENGTH = 100;

/** What is left out stays as it is. Nothing here can be emptied. */
export class UpdateProfileDto {
  @ApiPropertyOptional({ minLength: 1, maxLength: NAME_MAX_LENGTH })
  @MayBeLeftOut()
  @IsString()
  @IsNotBlank('Écrivez votre prénom.')
  @MaxLength(NAME_MAX_LENGTH)
  firstName?: string;

  @ApiPropertyOptional({ minLength: 1, maxLength: NAME_MAX_LENGTH })
  @MayBeLeftOut()
  @IsString()
  @IsNotBlank('Écrivez votre nom.')
  @MaxLength(NAME_MAX_LENGTH)
  lastName?: string;

  /** The language of the pages and of the e-mails. */
  @ApiPropertyOptional({ enum: Locale })
  @MayBeLeftOut()
  @IsEnum(Locale)
  locale?: Locale;
}
