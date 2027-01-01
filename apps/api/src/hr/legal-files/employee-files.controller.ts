import { Body, Controller, Get, Param, Patch, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { type AuthenticatedUser, CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import { getRequestMeta } from '../../auth/utils/request-meta.utils';
import {
  EmployeeFileDto,
  ListEmployeeFilesDto,
  ListEmployeeFilesQueryDto,
  UpdateEmployeeFileDto,
} from './employee-file.dto';
import { EmployeeFilesService } from './employee-files.service';

/** Identity numbers and bank accounts: for the direction of the school and for each employee alone. */
@ApiTags('hr')
@ApiBearerAuth()
@Roles(UserRole.SCHOOL_ADMIN)
@Controller('hr/employee-files')
export class EmployeeFilesController {
  constructor(private readonly files: EmployeeFilesService) {}

  @Get()
  @ApiOperation({ summary: 'Everybody on the payroll, with what is missing from their legal file' })
  @ApiResponse({ status: 200, type: ListEmployeeFilesDto })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListEmployeeFilesQueryDto,
  ): Promise<ListEmployeeFilesDto> {
    return this.files.list(query, user);
  }

  @Get(':userId')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  @ApiOperation({ summary: 'The legal file of one employee; an employee reads their own' })
  @ApiResponse({ status: 200, type: EmployeeFileDto })
  read(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId') userId: string,
  ): Promise<EmployeeFileDto> {
    return this.files.read(userId, user);
  }

  @Patch(':userId')
  @ApiOperation({ summary: 'Fill in or correct the legal file of an employee' })
  @ApiResponse({ status: 200, type: EmployeeFileDto })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('userId') userId: string,
    @Body() dto: UpdateEmployeeFileDto,
    @Req() req: Request,
  ): Promise<EmployeeFileDto> {
    return this.files.update(userId, dto, { actor, meta: getRequestMeta(req) });
  }
}
