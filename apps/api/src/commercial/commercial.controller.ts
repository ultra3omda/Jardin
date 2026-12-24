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
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { ResendInviteDto, SentInviteDto } from '../admin/dto/director-invitation.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { CommercialService } from './commercial.service';
import {
  ContractSummaryDto,
  CreateOrganizationResponseDto,
  OrganizationSummaryDto,
} from './dto/commercial-response.dto';
import { ContractInputDto } from './dto/contract-input.dto';
import { ContractUploadUrlDto, ContractUploadUrlResponseDto } from './dto/contract-upload-url.dto';
import { CreateOrganizationDto } from './dto/create-organization.dto';
import { OrganizationContractsService } from './organization-contracts.service';

@ApiTags('commercial')
@ApiBearerAuth('access-token')
@Roles(UserRole.SUPER_ADMIN, UserRole.COMMERCIAL)
@Controller('commercial')
export class CommercialController {
  constructor(
    private readonly commercial: CommercialService,
    private readonly contracts: OrganizationContractsService,
  ) {}

  @Post('contracts/upload-url')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Mint a presigned R2 URL to upload a signed contract PDF' })
  @ApiResponse({ status: 201, type: ContractUploadUrlResponseDto })
  async uploadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ContractUploadUrlDto,
    @Req() req: Request,
  ): Promise<ContractUploadUrlResponseDto> {
    return this.contracts.createUploadUrl(user, dto.contentType, getRequestMeta(req));
  }

  @Post('organizations')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a signed organization + contract + invite its admin' })
  @ApiResponse({ status: 201, type: CreateOrganizationResponseDto })
  async createOrganization(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateOrganizationDto,
    @Req() req: Request,
  ): Promise<CreateOrganizationResponseDto> {
    return this.commercial.createOrganization(user, dto, getRequestMeta(req));
  }

  @Get('organizations')
  @ApiOperation({ summary: 'List organizations (own for COMMERCIAL, all for SUPER_ADMIN)' })
  @ApiResponse({ status: 200, type: [OrganizationSummaryDto] })
  async listOrganizations(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OrganizationSummaryDto[]> {
    return this.commercial.listOrganizations(user);
  }

  @Get('organizations/:id')
  @ApiOperation({ summary: 'Get a single organization summary' })
  @ApiResponse({ status: 200, type: OrganizationSummaryDto })
  async getOrganization(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<OrganizationSummaryDto> {
    return this.commercial.getOrganization(id, user);
  }

  @Post('organizations/:id/resend-invite')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Invite the director of a school nobody has joined yet again',
    description: 'At another address if one is given. The previous links stop working.',
  })
  @ApiResponse({ status: 201, type: SentInviteDto })
  async resendInvite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() { email }: ResendInviteDto,
    @Req() req: Request,
  ): Promise<SentInviteDto> {
    return this.commercial.resendInvite(id, user, getRequestMeta(req), email);
  }

  @Get('organizations/:id/contract')
  @ApiOperation({ summary: 'Get a signed download URL for the latest contract PDF' })
  @ApiResponse({ status: 200 })
  async contract(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<{ url: string; fileName: string }> {
    return this.contracts.createDownloadUrl(id, user);
  }

  @Post('organizations/:id/contract')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Attach a signed contract to a school registered without one' })
  @ApiResponse({ status: 201, type: ContractSummaryDto })
  async attachContract(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ContractInputDto,
    @Req() req: Request,
  ): Promise<ContractSummaryDto> {
    return this.contracts.attach(id, dto, user, getRequestMeta(req));
  }
}
