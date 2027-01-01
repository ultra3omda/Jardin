import { Body, Controller, Get, Patch, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { type AuthenticatedUser, CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { getRequestMeta } from '../../auth/utils/request-meta.utils';
import { EmployerProfileDto, UpdateEmployerProfileDto } from './employer-profile.dto';
import { EmployerProfileService } from './employer-profile.service';

@ApiTags('hr')
@ApiBearerAuth()
@Roles(UserRole.SCHOOL_ADMIN)
@Controller('hr/employer')
export class EmployerProfileController {
  constructor(private readonly employer: EmployerProfileService) {}

  @Get()
  @ApiOperation({ summary: 'The school as an employer, with what its payslips still need' })
  @ApiResponse({ status: 200, type: EmployerProfileDto })
  read(@CurrentUser() user: AuthenticatedUser): Promise<EmployerProfileDto> {
    return this.employer.read(user);
  }

  @Patch()
  @ApiOperation({ summary: 'Fill in or correct what the law asks of the employer' })
  @ApiResponse({ status: 200, type: EmployerProfileDto })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpdateEmployerProfileDto,
    @Req() req: Request,
  ): Promise<EmployerProfileDto> {
    return this.employer.update(dto, { actor, meta: getRequestMeta(req) });
  }
}
