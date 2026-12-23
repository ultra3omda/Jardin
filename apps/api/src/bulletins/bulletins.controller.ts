import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request, Response } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { BulletinsService } from './bulletins.service';
import { ClassBulletinsService } from './class-bulletins.service';
import {
  BulletinResponseDto,
  type ChildBulletinsDto,
  GenerateBulletinDto,
} from './dto/bulletin.dto';
import {
  ClassBulletinsDto,
  ClassBulletinsQueryDto,
  ClassIssueResultDto,
  ClassPdfQueryDto,
  GenerateClassBulletinsDto,
} from './dto/class-bulletins.dto';

/**
 * Returned, never written on the response by hand: the request transaction must
 * be committed before the browser is told that the card was issued.
 */
function pdfFile(pdf: Buffer, name: string): StreamableFile {
  return new StreamableFile(pdf, {
    type: 'application/pdf',
    disposition: `inline; filename="${name.replace(/[^\w-]/g, '')}.pdf"`,
    length: pdf.length,
  });
}

/** V6 — Bulletins: issued by the direction, read by everyone concerned. */
@ApiTags('bulletins')
@ApiBearerAuth()
@Controller('bulletins')
export class BulletinsController {
  constructor(
    private readonly service: BulletinsService,
    private readonly classes: ClassBulletinsService,
  ) {}

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  @ApiOperation({
    summary: 'Where the cards of a class stand for a term, the current one by default',
  })
  @ApiResponse({ status: 200, type: ClassBulletinsDto })
  overview(
    @CurrentUser() user: AuthenticatedUser,
    @Query() { classId, gradePeriodId }: ClassBulletinsQueryDto,
  ): Promise<ClassBulletinsDto> {
    return this.classes.overview(user, classId, gradePeriodId);
  }

  @Get('my-children')
  @Roles(UserRole.PARENT)
  @ApiOperation({
    summary: 'Parent: own children + the cards the school has issued (for download)',
  })
  myChildren(@CurrentUser() user: AuthenticatedUser): Promise<ChildBulletinsDto[]> {
    return this.service.listForMyChildren(user);
  }

  @Get('class-pdf')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  @ApiOperation({ summary: 'Every issued card of a class for a term, in one file' })
  @ApiResponse({ status: 200, description: 'application/pdf' })
  async classPdf(
    @CurrentUser() user: AuthenticatedUser,
    @Query() { classId, gradePeriodId }: ClassPdfQueryDto,
  ): Promise<StreamableFile> {
    const pdf = await this.classes.print(user, classId, gradePeriodId);
    return pdfFile(pdf, `bulletins_${classId}_${gradePeriodId}`);
  }

  @Post('generate')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Issue the card of a pupil, or issue it again. Returns the PDF.' })
  @ApiResponse({ status: 200, description: 'application/pdf' })
  async generate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateBulletinDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { pdf, bulletin } = await this.service.generate(dto, user, getRequestMeta(req));
    res.setHeader('X-Bulletin-Id', bulletin.id);
    return pdfFile(pdf, `bulletin_${bulletin.studentId}_${bulletin.gradePeriodId}`);
  }

  @Post('generate-class')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Issue the missing cards of a class, or those of the pupils named' })
  @ApiResponse({ status: 200, type: ClassIssueResultDto })
  generateClass(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateClassBulletinsDto,
    @Req() req: Request,
  ): Promise<ClassIssueResultDto> {
    return this.classes.issueAll(dto, user, getRequestMeta(req));
  }

  @Get(':studentId/:gradePeriodId/pdf')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({
    summary: 'The card as it was issued; before that, a preview for the direction and teachers',
  })
  @ApiResponse({ status: 200, description: 'application/pdf' })
  async pdf(
    @CurrentUser() user: AuthenticatedUser,
    @Param('studentId') studentId: string,
    @Param('gradePeriodId') gradePeriodId: string,
  ): Promise<StreamableFile> {
    const pdf = await this.service.getPdf({ studentId, gradePeriodId }, user);
    return pdfFile(pdf, `bulletin_${studentId}_${gradePeriodId}`);
  }

  @Get(':studentId/:gradePeriodId/latest')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({ summary: 'When and by whom the card was issued' })
  @ApiResponse({ status: 200, type: BulletinResponseDto })
  @ApiResponse({ status: 404, description: 'BULLETIN_NOT_ISSUED' })
  latest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('studentId') studentId: string,
    @Param('gradePeriodId') gradePeriodId: string,
  ): Promise<BulletinResponseDto> {
    return this.service.getLatest(studentId, gradePeriodId, user);
  }
}
