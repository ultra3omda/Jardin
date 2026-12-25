import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import {
  PastPromotionsDto,
  PromoteDto,
  PromotionPreviewDto,
  PromotionResultDto,
  PromotionUndoneDto,
} from './dto/promotion.dto';
import { PromotionHistoryService } from './promotion-history.service';
import { PromotionService } from './promotion.service';

/** G7 — Passage de classe (SCHOOL_ADMIN). */
@ApiTags('classes')
@ApiBearerAuth()
@Controller('classes/promote')
export class PromotionController {
  constructor(
    private readonly service: PromotionService,
    private readonly past: PromotionHistoryService,
  ) {}

  @Post('preview')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Prévisualise la promotion (sans écrire)' })
  @ApiResponse({ status: 201, type: PromotionPreviewDto })
  preview(
    @CurrentUser() u: AuthenticatedUser,
    @Body() dto: PromoteDto,
  ): Promise<PromotionPreviewDto> {
    return this.service.preview(u.tenantId!, dto);
  }

  @Post('commit')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Exécute la promotion (transactionnel + journalisé)' })
  @ApiResponse({ status: 201, type: PromotionResultDto })
  commit(
    @CurrentUser() u: AuthenticatedUser,
    @Body() dto: PromoteDto,
    @Req() req: Request,
  ): Promise<PromotionResultDto> {
    return this.service.commit(u.tenantId!, u, dto, getRequestMeta(req));
  }

  @Get('history')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Les derniers passages de classe' })
  @ApiResponse({ status: 200, type: PastPromotionsDto })
  history(@CurrentUser() u: AuthenticatedUser): Promise<PastPromotionsDto> {
    return this.past.list(u.tenantId!);
  }

  @Post(':logId/undo')
  @Roles(UserRole.SCHOOL_ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Remet dans leur classe les élèves qu’un passage a déplacés ou fait sortir',
  })
  @ApiResponse({ status: 200, type: PromotionUndoneDto })
  undo(
    @CurrentUser() u: AuthenticatedUser,
    @Param('logId') logId: string,
    @Req() req: Request,
  ): Promise<PromotionUndoneDto> {
    return this.past.undo(u.tenantId!, u, logId, getRequestMeta(req));
  }
}
