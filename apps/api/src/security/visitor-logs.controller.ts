import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import {
  CreateVisitorLogDto,
  ListVisitorLogsQueryDto,
  ListVisitorLogsResponseDto,
  UpdateVisitorLogDto,
  VisitorLogResponseDto,
} from './dto/visitor-log.dto';
import { VisitorLogsService } from './visitor-logs.service';

/**
 * T2b — Journal des visiteurs (niveau école).
 * RBAC : SCHOOL_ADMIN + STAFF. PARENT/TEACHER : aucun accès.
 */
@ApiTags('visitor-logs')
@ApiBearerAuth()
@Controller('visitor-logs')
export class VisitorLogsController {
  constructor(private readonly service: VisitorLogsService) {}

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'List visitor logs' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListVisitorLogsQueryDto,
  ): Promise<ListVisitorLogsResponseDto> {
    return this.service.list(query, user);
  }

  @Get(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<VisitorLogResponseDto> {
    return this.service.getById(id, user);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateVisitorLogDto,
  ): Promise<VisitorLogResponseDto> {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateVisitorLogDto,
    @Req() req: Request,
  ): Promise<VisitorLogResponseDto> {
    return this.service.update(id, dto, user, getRequestMeta(req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.service.remove(id, user, getRequestMeta(req));
  }
}
