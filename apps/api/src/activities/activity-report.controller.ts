import { Body, Controller, Get, Param, Post, Req, type StreamableFile } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { OpenedByLink } from '../auth/document-links/opened-by-link.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { pdfFile } from '../common/http/pdf-file';
import { ActivityReportService } from './activity-report.service';
import { ActivityReportResponseDto, ReportPhotoUrlDto, UpsertReportDto } from './dto/activity-report.dto';

/** G5 — Rapports d'activité PDF (cahier d'activités parents). */
@ApiTags('activities')
@ApiBearerAuth()
@Controller('activities')
export class ActivityReportController {
  constructor(private readonly service: ActivityReportService) {}

  @Post(':id/report')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: "Crée/met à jour le rapport d'une activité" })
  upsert(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpsertReportDto,
    @Req() req: Request,
  ): Promise<ActivityReportResponseDto> {
    return this.service.upsert(id, dto, u, getRequestMeta(req));
  }

  @Get(':id/report')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.PARENT)
  get(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ActivityReportResponseDto | null> {
    return this.service.get(id, u);
  }

  @Get(':id/report/pdf')
  @OpenedByLink()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiResponse({ status: 200, description: 'application/pdf' })
  async pdf(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string): Promise<StreamableFile> {
    const { pdf, name } = await this.service.getPdf(id, u);
    return pdfFile(pdf, name);
  }

  @Post(':id/report/photo-upload-url')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  photoUrl(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ReportPhotoUrlDto,
  ) {
    return this.service.photoUploadUrl(id, dto.contentType, u);
  }
}
