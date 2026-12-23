import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { InviteDirectorDto, ResendInviteDto, SentInviteDto } from './dto/director-invitation.dto';
import { CreateTenantResponseDto, TenantSummaryDto } from './dto/tenant-response.dto';
import { SeedPersonasDto, SeedPersonasResponseDto } from './dto/seed-personas.dto';
import { SchoolDirectorsService } from './school-directors.service';
import { TenantSummariesService } from './tenant-summaries.service';
import { TenantsService } from './tenants.service';

@ApiTags('admin')
@ApiBearerAuth('access-token')
@Roles(UserRole.SUPER_ADMIN)
@Controller('admin/tenants')
export class TenantsController {
  constructor(
    private readonly tenants: TenantsService,
    private readonly summaries: TenantSummariesService,
    private readonly directors: SchoolDirectorsService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a tenant + invite SCHOOL_ADMIN (SUPER_ADMIN only)' })
  @ApiResponse({ status: 201, type: CreateTenantResponseDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateTenantDto,
    @Req() req: Request,
  ): Promise<CreateTenantResponseDto> {
    return this.tenants.create(user.id, dto, getRequestMeta(req));
  }

  @Get()
  @ApiOperation({ summary: 'List all tenants (SUPER_ADMIN only)' })
  @ApiResponse({ status: 200, type: [TenantSummaryDto] })
  async list(): Promise<TenantSummaryDto[]> {
    return this.summaries.list();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get tenant by id (SUPER_ADMIN only)' })
  @ApiResponse({ status: 200, type: TenantSummaryDto })
  async getById(@Param('id') id: string): Promise<TenantSummaryDto> {
    return this.summaries.getById(id);
  }

  @Post(':id/personas')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Open the first teacher/parent/staff accounts (SUPER_ADMIN only)' })
  @ApiResponse({ status: 201, type: SeedPersonasResponseDto })
  async seedPersonas(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SeedPersonasDto,
    @Req() req: Request,
  ): Promise<SeedPersonasResponseDto> {
    return this.tenants.seedPersonas(user.id, id, dto, getRequestMeta(req));
  }

  @Post(':id/resend-invite')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Invite the director of a school nobody has joined yet again (SUPER_ADMIN only)',
    description: 'At another address if one is given. The previous links stop working.',
  })
  @ApiResponse({ status: 201, type: SentInviteDto })
  async resendInvite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() { email }: ResendInviteDto,
    @Req() req: Request,
  ): Promise<SentInviteDto> {
    return this.directors.resendInvite(id, { id: user.id, meta: getRequestMeta(req) }, email);
  }

  @Post(':id/director-invitations')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Invite one more person to direct a school (SUPER_ADMIN only)',
    description: 'Creates nothing but the invitation: the account comes with the answer.',
  })
  @ApiResponse({ status: 201, type: SentInviteDto })
  async inviteDirector(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() { email }: InviteDirectorDto,
    @Req() req: Request,
  ): Promise<SentInviteDto> {
    return this.directors.inviteDirector(id, { id: user.id, meta: getRequestMeta(req) }, email);
  }

  @Post(':id/domain/retry')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Retry/kick domain provisioning for a tenant (SUPER_ADMIN only)' })
  @ApiResponse({ status: 202 })
  async retryDomain(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<{ domainStatus: string }> {
    return this.tenants.retryDomain(id, { id: user.id, meta: getRequestMeta(req) });
  }
}
