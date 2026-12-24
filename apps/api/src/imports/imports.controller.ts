import type { Locale } from '@ecole-saas/shared';
import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import type { Request, Response } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { LocalePipe } from '../common/http/locale.pipe';
import { MAX_IMPORT_BYTES } from './file-parse.util';
import type { ImportList, ImportResult } from './import-types';
import { ImportsService } from './imports.service';
import { inWordsOf, refusal } from './refusal';
import { buildCsvTemplate, buildXlsxTemplate } from './template.util';
import { importTexts } from './texts';

/** Reading a file and opening accounts keep the server busy for seconds. */
const FILES = { default: { limit: 20, ttl: 60_000 } };

@ApiTags('imports')
@ApiBearerAuth('access-token')
@Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN, UserRole.STAFF)
@Controller('imports')
export class ImportsController {
  constructor(private readonly imports: ImportsService) {}

  @Get('entities')
  @ApiOperation({ summary: 'List importable entities for the current user' })
  listEntities(
    @CurrentUser() user: AuthenticatedUser,
    @Query('locale', LocalePipe) locale: Locale,
  ): Promise<ImportList[]> {
    return this.imports.listEntities(user, locale);
  }

  @Get(':entity/template')
  @ApiOperation({ summary: 'Download the import template (.xlsx or .csv)' })
  async template(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entity') entityId: string,
    @Query('format') format: string | undefined,
    @Query('locale', LocalePipe) locale: Locale,
    @Res() res: Response,
  ): Promise<void> {
    const { name, columns, texts } = await this.imports.modelOf(entityId, user, locale);
    if (format === 'csv') {
      const csv = buildCsvTemplate(columns);
      res
        .setHeader('Content-Type', 'text/csv; charset=utf-8')
        .setHeader('Content-Disposition', `attachment; filename="${entityId}-template.csv"`)
        .send(csv);
      return;
    }
    const xlsx = await buildXlsxTemplate(name, columns, texts);
    res
      .setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .setHeader('Content-Disposition', `attachment; filename="${entityId}-template.xlsx"`)
      .send(xlsx);
  }

  @Post(':entity')
  @Throttle(FILES)
  @ApiOperation({ summary: 'Validate (dryRun) or import an uploaded .xlsx/.csv file' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_BYTES } }))
  async run(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entity') entityId: string,
    // A trial run unless it is explicitly "false".
    @Query('dryRun') dryRun: string | undefined,
    @Query('locale', LocalePipe) locale: Locale,
    @Req() req: Request,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<ImportResult> {
    if (!file) throw inWordsOf(importTexts(locale), refusal('FILE_REQUIRED'));
    const meta = getRequestMeta(req);
    return this.imports.run(entityId, file, { user, dryRun: dryRun !== 'false', locale, meta });
  }
}
