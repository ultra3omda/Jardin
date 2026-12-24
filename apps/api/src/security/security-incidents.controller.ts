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
  CreateSecurityIncidentDto,
  ListSecurityIncidentsQueryDto,
  ListSecurityIncidentsResponseDto,
  ResolveSecurityIncidentDto,
  SecurityIncidentResponseDto,
  UpdateSecurityIncidentDto,
} from './dto/security-incident.dto';
import { SecurityIncidentsService } from './security-incidents.service';

/**
 * T2b — Incidents de sécurité (niveau école).
 * RBAC : SCHOOL_ADMIN + STAFF (CRUD + résolution). PARENT/TEACHER : aucun accès.
 */
@ApiTags('security-incidents')
@ApiBearerAuth()
@Controller('security-incidents')
export class SecurityIncidentsController {
  constructor(private readonly service: SecurityIncidentsService) {}

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'List security incidents (optional status filter)' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListSecurityIncidentsQueryDto,
  ): Promise<ListSecurityIncidentsResponseDto> {
    return this.service.list(query, user);
  }

  @Get(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  getById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<SecurityIncidentResponseDto> {
    return this.service.getById(id, user);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSecurityIncidentDto,
  ): Promise<SecurityIncidentResponseDto> {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateSecurityIncidentDto,
    @Req() req: Request,
  ): Promise<SecurityIncidentResponseDto> {
    return this.service.update(id, dto, user, getRequestMeta(req));
  }

  @Post(':id/resolve')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'Mark a security incident resolved' })
  resolve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ResolveSecurityIncidentDto,
    @Req() req: Request,
  ): Promise<SecurityIncidentResponseDto> {
    return this.service.resolve(id, dto, user, getRequestMeta(req));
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
