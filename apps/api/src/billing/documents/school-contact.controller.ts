import { Body, Controller, Get, Patch, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { type AuthenticatedUser, CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { getRequestMeta } from '../../auth/utils/request-meta.utils';
import { SchoolContactDto, UpdateSchoolContactDto } from './school-contact.dto';
import { SchoolContactService } from './school-contact.service';

@ApiTags('admin')
@ApiBearerAuth()
@Roles(UserRole.SCHOOL_ADMIN)
@Controller('admin/tenant/contact')
export class SchoolContactController {
  constructor(private readonly contact: SchoolContactService) {}

  @Get()
  @ApiOperation({ summary: 'How to reach the school, as its invoices and receipts say it' })
  @ApiResponse({ status: 200, type: SchoolContactDto })
  read(@CurrentUser() user: AuthenticatedUser): Promise<SchoolContactDto> {
    return this.contact.read(user);
  }

  @Patch()
  @ApiOperation({ summary: 'Change the address, phone, e-mail or tax id of the school' })
  @ApiResponse({ status: 200, type: SchoolContactDto })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateSchoolContactDto,
    @Req() req: Request,
  ): Promise<SchoolContactDto> {
    return this.contact.update(user, dto, getRequestMeta(req));
  }
}
