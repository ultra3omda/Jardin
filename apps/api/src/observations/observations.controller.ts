import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import {
  BulkObservationDto,
  BulkObservationResponseDto,
  CreateObservationDto,
  ListObservationsQueryDto,
  ListObservationsResponseDto,
  MediaUploadUrlDto,
  MediaUploadUrlResponseDto,
  ObservationFiltersDto,
  ObservationResponseDto,
  UpdateObservationDto,
} from './dto/observations.dto';
import { ObservationsService } from './observations.service';

/** G3 — Observations structurées. */
@ApiTags('observations')
@ApiBearerAuth()
@Controller('observations')
export class ObservationsController {
  constructor(private readonly service: ObservationsService) {}

  @Get('feed')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({ summary: 'Les observations, par pages (parent : ses enfants, si partagées)' })
  @ApiResponse({ status: 200, type: ListObservationsResponseDto })
  feed(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListObservationsQueryDto,
  ): Promise<ListObservationsResponseDto> {
    return this.service.feed(query, user);
  }

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({
    summary: 'The latest observations as a plain list, for phones not up to date: see /feed',
    deprecated: true,
  })
  @ApiResponse({ status: 200, type: [ObservationResponseDto] })
  latest(
    @CurrentUser() user: AuthenticatedUser,
    @Query() filters: ObservationFiltersDto,
  ): Promise<ObservationResponseDto[]> {
    return this.service.latest(filters, user);
  }

  @Post()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiResponse({ status: 201, type: ObservationResponseDto })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateObservationDto,
  ): Promise<ObservationResponseDto> {
    return this.service.create(dto, user);
  }

  @Post('bulk')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Même observation pour plusieurs élèves (batchId partagé)' })
  @ApiResponse({ status: 201, type: BulkObservationResponseDto })
  createForGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: BulkObservationDto,
  ): Promise<BulkObservationResponseDto> {
    return this.service.createForGroup(dto, user);
  }

  @Post('media-upload-url')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiResponse({ status: 201, type: MediaUploadUrlResponseDto })
  mediaUploadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: MediaUploadUrlDto,
  ): Promise<MediaUploadUrlResponseDto> {
    return this.service.openMediaUpload(dto.contentType, user);
  }

  @Patch(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Change or share one: its author and the direction only' })
  @ApiResponse({ status: 200, type: ObservationResponseDto })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateObservationDto,
    @Req() req: Request,
  ): Promise<ObservationResponseDto> {
    return this.service.update(id, dto, user, getRequestMeta(req));
  }

  @Delete(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Remove one: its author and the direction only' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.service.remove(id, user, getRequestMeta(req));
  }
}
