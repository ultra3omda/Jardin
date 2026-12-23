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
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import {
  CreateHomeworkDto,
  HomeworkAttachmentUploadDto,
  HomeworkAttachmentUploadResponseDto,
  HomeworkResponseDto,
  HomeworkWithSubmissionsDto,
  ListChildHomeworkQueryDto,
  ListChildHomeworkResponseDto,
  ListHomeworkQueryDto,
  ListHomeworkResponseDto,
  UpdateHomeworkDto,
  UpsertSubmissionDto,
} from './dto/homework.dto';
import { FamilyHomeworkService } from './family-homework.service';
import { HomeworkTrackingService } from './homework-tracking.service';
import { HomeworkService } from './homework.service';

/** Devoirs (TAF). */
@ApiTags('homework')
@ApiBearerAuth()
@Controller('homework')
export class HomeworkController {
  constructor(
    private readonly service: HomeworkService,
    private readonly tracking: HomeworkTrackingService,
    private readonly families: FamilyHomeworkService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.TEACHER, UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Create a homework for a class (TEACHER on own class / ADMIN)' })
  @ApiResponse({ status: 201, type: HomeworkResponseDto })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateHomeworkDto,
  ): Promise<HomeworkResponseDto> {
    return this.service.create(dto, user);
  }

  @Get()
  @Roles(UserRole.TEACHER, UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'List homework (a teacher: of their classes, and what they wrote)' })
  @ApiResponse({ status: 200, type: ListHomeworkResponseDto })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListHomeworkQueryDto,
  ): Promise<ListHomeworkResponseDto> {
    return this.service.list(query, user);
  }

  @Get('my-children')
  @Roles(UserRole.PARENT)
  @ApiOperation({ summary: "Homework for the parent's children (with each child's status)" })
  @ApiResponse({ status: 200, type: ListChildHomeworkResponseDto })
  myChildren(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListChildHomeworkQueryDto,
  ): Promise<ListChildHomeworkResponseDto> {
    return this.families.list(query, user);
  }

  @Post('attachment-upload-url')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.TEACHER, UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Get a signed R2 PUT URL for a homework attachment' })
  @ApiResponse({ status: 200, type: HomeworkAttachmentUploadResponseDto })
  attachmentUploadUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: HomeworkAttachmentUploadDto,
  ): Promise<HomeworkAttachmentUploadResponseDto> {
    return this.service.openAttachmentUpload(dto.contentType, user);
  }

  @Get(':id')
  @Roles(UserRole.TEACHER, UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Homework detail with the class roster + submissions' })
  @ApiResponse({ status: 200, type: HomeworkWithSubmissionsDto })
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<HomeworkWithSubmissionsDto> {
    return this.tracking.open(id, user);
  }

  @Patch(':id')
  @Roles(UserRole.TEACHER, UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Update a homework' })
  @ApiResponse({ status: 200, type: HomeworkResponseDto })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateHomeworkDto,
    @Req() req: Request,
  ): Promise<HomeworkResponseDto> {
    return this.service.update(id, dto, user, getRequestMeta(req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.TEACHER, UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Soft-delete a homework' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.service.remove(id, user, getRequestMeta(req));
  }

  @Put(':id/submissions')
  @Roles(UserRole.TEACHER, UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: "Track a student's submission status (TEACHER / ADMIN)" })
  @ApiResponse({ status: 200, type: HomeworkWithSubmissionsDto })
  upsertSubmission(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpsertSubmissionDto,
    @Req() req: Request,
  ): Promise<HomeworkWithSubmissionsDto> {
    return this.tracking.track(id, dto, user, getRequestMeta(req));
  }
}
