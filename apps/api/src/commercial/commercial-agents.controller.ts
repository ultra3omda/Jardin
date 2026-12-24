import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser, type AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { CommercialAgentsService } from './commercial-agents.service';
import { CommercialAgentDto } from './dto/commercial-response.dto';
import { CreateCommercialAgentDto } from './dto/create-commercial-agent.dto';
import { UpdateCommercialAgentDto } from './dto/update-commercial-agent.dto';

@ApiTags('commercial')
@ApiBearerAuth('access-token')
@Roles(UserRole.SUPER_ADMIN)
@Controller('commercial/agents')
export class CommercialAgentsController {
  constructor(private readonly agents: CommercialAgentsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a COMMERCIAL sub-admin (SUPER_ADMIN only)' })
  @ApiResponse({ status: 201, type: CommercialAgentDto })
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCommercialAgentDto,
    @Req() req: Request,
  ): Promise<CommercialAgentDto> {
    return this.agents.create(dto, { id: user.id, meta: getRequestMeta(req) });
  }

  @Get()
  @ApiOperation({ summary: 'List COMMERCIAL sub-admins (SUPER_ADMIN only)' })
  @ApiQuery({
    name: 'includeInactive',
    required: false,
    description: 'true to list the deactivated agents too',
  })
  @ApiResponse({ status: 200, type: [CommercialAgentDto] })
  async list(@Query('includeInactive') includeInactive?: string): Promise<CommercialAgentDto[]> {
    return this.agents.list({ includeInactive: includeInactive === 'true' });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Deactivate or reactivate a COMMERCIAL sub-admin (SUPER_ADMIN only)' })
  @ApiResponse({ status: 200, type: CommercialAgentDto })
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() { isActive }: UpdateCommercialAgentDto,
    @Req() req: Request,
  ): Promise<CommercialAgentDto> {
    return this.agents.setActive(id, isActive, { id: user.id, meta: getRequestMeta(req) });
  }
}
