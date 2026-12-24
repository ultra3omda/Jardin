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
import { ClassesService } from './classes.service';
import {
  AssignTeacherDto,
  ClassResponseDto,
  ClassTeacherResponseDto,
  CreateClassDto,
  CreateTimeSlotDto,
  ListClassesResponseDto,
  MyScheduleResponseDto,
  TimeSlotResponseDto,
  UpdateClassDto,
  UpdateTimeSlotDto,
} from './dto/class.dto';
import { TimetableService } from './timetable.service';

/**
 * V4 — Classes + Teachers assignments + EDT TimeSlots.
 */
@ApiTags('classes')
@ApiBearerAuth()
@Controller('classes')
export class ClassesController {
  constructor(
    private readonly service: ClassesService,
    private readonly timetable: TimetableService,
  ) {}

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({
    summary:
      'List classes (optionally filter by schoolYear). A parent gets those of their children',
  })
  @ApiResponse({ status: 200, type: ListClassesResponseDto })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('schoolYear') schoolYear?: string,
    @Query('mine') mine?: string,
  ): Promise<ListClassesResponseDto> {
    return this.service.list(user, schoolYear, mine === 'true');
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Create a class (SCHOOL_ADMIN)' })
  @ApiResponse({ status: 201, type: ClassResponseDto })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateClassDto,
    @Req() req: Request,
  ): Promise<ClassResponseDto> {
    return this.service.create(dto, user, getRequestMeta(req));
  }

  @Get('my-schedule')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  @ApiOperation({
    summary: "The caller's own timetable across all their classes (current school year by default)",
  })
  @ApiResponse({ status: 200, type: MyScheduleResponseDto })
  mySchedule(
    @CurrentUser() user: AuthenticatedUser,
    @Query('schoolYear') schoolYear?: string,
  ): Promise<MyScheduleResponseDto> {
    return this.timetable.mySchedule(user, schoolYear);
  }

  @Get(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({ summary: 'Get class detail (incl. teachers + timeSlots)' })
  @ApiResponse({ status: 200, type: ClassResponseDto })
  detail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<ClassResponseDto> {
    return this.service.findById(id, user);
  }

  @Patch(':id')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary: 'Update class name, level or school year (SCHOOL_ADMIN)',
    description:
      '409 CLASS_ALREADY_EXISTS when the name is taken that year, CLASS_YEAR_LOCKED when the class already has marks or attendance.',
  })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateClassDto,
    @Req() req: Request,
  ): Promise<ClassResponseDto> {
    return this.service.update(id, dto, user, getRequestMeta(req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary: 'Soft-delete an empty class (SCHOOL_ADMIN)',
    description: '409 CLASS_NOT_EMPTY, with `studentCount`, while it has pupils.',
  })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.service.remove(id, user, getRequestMeta(req));
  }

  @Post(':id/teachers')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Assign a teacher to the class (SCHOOL_ADMIN)' })
  @ApiResponse({ status: 201, type: ClassTeacherResponseDto })
  assignTeacher(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AssignTeacherDto,
    @Req() req: Request,
  ): Promise<ClassTeacherResponseDto> {
    return this.service.assignTeacher(id, dto, user, getRequestMeta(req));
  }

  @Delete('teachers/:assignmentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Remove a teacher assignment (SCHOOL_ADMIN)' })
  unassignTeacher(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assignmentId') assignmentId: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.service.unassignTeacher(assignmentId, user, getRequestMeta(req));
  }

  @Post(':id/timeslots')
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary: 'Add a weekly recurring time slot to the class (SCHOOL_ADMIN)',
    description:
      '409 CLASS_ALREADY_HAS_LESSON, TEACHER_ALREADY_TEACHING or, without `allowRoomConflict`, ROOM_ALREADY_USED: `conflict` is the other lesson.',
  })
  @ApiResponse({ status: 201, type: TimeSlotResponseDto })
  createTimeSlot(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreateTimeSlotDto,
  ): Promise<TimeSlotResponseDto> {
    return this.timetable.addLesson(id, dto, user);
  }

  @Patch('timeslots/:slotId')
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Update a time slot (SCHOOL_ADMIN). Same refusals as creating one' })
  updateTimeSlot(
    @CurrentUser() user: AuthenticatedUser,
    @Param('slotId') slotId: string,
    @Body() dto: UpdateTimeSlotDto,
    @Req() req: Request,
  ): Promise<TimeSlotResponseDto> {
    return this.timetable.changeLesson(slotId, dto, user, getRequestMeta(req));
  }

  @Delete('timeslots/:slotId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Delete a time slot (SCHOOL_ADMIN)' })
  deleteTimeSlot(
    @CurrentUser() user: AuthenticatedUser,
    @Param('slotId') slotId: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.timetable.removeLesson(slotId, user, getRequestMeta(req));
  }
}
