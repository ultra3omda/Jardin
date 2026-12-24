import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import {
  ActivityResponseDto,
  AddParticipationDto,
  CreateActivityDto,
  FillFromAttendanceQueryDto,
  FillParticipationsResponseDto,
  ListActivitiesQueryDto,
  ListActivitiesResponseDto,
  ParticipationResponseDto,
  UpdateActivityDto,
} from './dto/activity.dto';
import { ActivitiesService } from './activities.service';
import { ParticipationsService } from './participations.service';

/** T2b — Activités périscolaires + participations. */
@ApiTags('activities')
@ApiBearerAuth()
@Controller('activities')
export class ActivitiesController {
  constructor(
    private readonly service: ActivitiesService,
    private readonly participants: ParticipationsService,
  ) {}

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'List the activities (parent → those of their children and of the whole school)' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListActivitiesQueryDto,
  ): Promise<ListActivitiesResponseDto> {
    return this.service.list(query, user);
  }

  @Get(':id/participations')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.PARENT)
  participations(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ParticipationResponseDto[]> {
    return this.participants.list(id, user);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateActivityDto): Promise<ActivityResponseDto> {
    return this.service.create(dto, user);
  }

  @Patch(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateActivityDto,
    @Req() req: Request,
  ): Promise<ActivityResponseDto> {
    return this.service.update(id, dto, user, getRequestMeta(req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.service.remove(id, user, getRequestMeta(req));
  }

  @Post(':id/participations')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  addParticipation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AddParticipationDto,
    @Req() req: Request,
  ): Promise<ParticipationResponseDto> {
    return this.participants.add(id, dto, user, getRequestMeta(req));
  }

  @Post(':id/participations/fill-from-attendance')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Add those who came to class that day, late children included' })
  fillFromAttendance(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query() query: FillFromAttendanceQueryDto,
    @Req() req: Request,
  ): Promise<FillParticipationsResponseDto> {
    return this.participants.fillFromAttendance(id, query, user, getRequestMeta(req));
  }

  @Delete(':id/participations/:studentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  removeParticipation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('studentId') studentId: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.participants.remove(id, studentId, user, getRequestMeta(req));
  }
}
