import { ApiPropertyOptional } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEmail, IsIn, IsInt, IsOptional, Max, MaxLength, Min } from 'class-validator';

export class CreateInviteTokenDto {
  @ApiPropertyOptional({
    example: 'futur-directeur@ecole.fr',
    description: 'If set, the register flow will reject any email that does not match this one.',
  })
  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  invitedEmail?: string;

  @ApiPropertyOptional({
    enum: [UserRole.SCHOOL_ADMIN],
    default: UserRole.SCHOOL_ADMIN,
    description:
      'Role the invitee will receive on registration. Only a director answers an invitation: the other people of a school receive a link to choose a password.',
  })
  @IsOptional()
  @IsIn([UserRole.SCHOOL_ADMIN])
  intendedRole?: UserRole;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: 90,
    default: 7,
    description: 'Token lifetime in days. Defaults to 7.',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(90)
  expiresInDays?: number;
}
