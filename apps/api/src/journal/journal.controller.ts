import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import {
  CreateDailyLogDto,
  DailyLogResponseDto,
  GroupJournalDto,
  JournalPhotoUploadDto,
  JournalPhotoUploadResponseDto,
  ListJournalQueryDto,
  ListJournalResponseDto,
  UpdateDailyLogDto,
} from './dto/journal.dto';
import { JournalWriterService } from './journal-writer.service';
import { JournalService } from './journal.service';

/** T2b — Journal quotidien (cahier de liaison). */
@ApiTags('journal')
@ApiBearerAuth()
@Controller('journal')
export class JournalController {
  constructor(
    private readonly service: JournalService,
    private readonly writer: JournalWriterService,
  ) {}

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'List daily log entries (parent → own children only)' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListJournalQueryDto,
  ): Promise<ListJournalResponseDto> {
    return this.service.list(query, user);
  }

  @Get(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.PARENT)
  getById(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<DailyLogResponseDto> {
    return this.service.getById(id, user);
  }

  @Post('photo-upload-url')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Signed R2 PUT URL for the daily photo' })
  photoUploadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: JournalPhotoUploadDto,
  ): Promise<JournalPhotoUploadResponseDto> {
    return this.service.getPhotoUploadUrl(dto.contentType, user);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Add to the day of a child (creates the entry, or completes it)' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateDailyLogDto,
    @Req() req: Request,
  ): Promise<DailyLogResponseDto> {
    return this.writer.save(dto, user, getRequestMeta(req));
  }

  @Post('bulk')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Add to the day of several children of a class, all or nothing' })
  createForGroup(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GroupJournalDto,
    @Req() req: Request,
  ): Promise<ListJournalResponseDto> {
    return this.writer.saveGroup(dto, user, getRequestMeta(req));
  }

  @Patch(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateDailyLogDto,
    @Req() req: Request,
  ): Promise<DailyLogResponseDto> {
    return this.writer.update(id, dto, user, getRequestMeta(req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.writer.remove(id, user, getRequestMeta(req));
  }
}
