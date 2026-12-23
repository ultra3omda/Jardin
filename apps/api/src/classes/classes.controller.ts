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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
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
  ): Promise<ClassResponseDto> {
    return this.service.create(dto, user);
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
  ): Promise<ClassResponseDto> {
    return this.service.update(id, dto, user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({
    summary: 'Soft-delete an empty class (SCHOOL_ADMIN)',
    description: '409 CLASS_NOT_EMPTY, with `studentCount`, while it has pupils.',
  })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string): Promise<void> {
    return this.service.remove(id, user);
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
  ): Promise<ClassTeacherResponseDto> {
    return this.service.assignTeacher(id, dto, user);
  }

  @Delete('teachers/:assignmentId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Remove a teacher assignment (SCHOOL_ADMIN)' })
  unassignTeacher(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assignmentId') assignmentId: string,
  ): Promise<void> {
    return this.service.unassignTeacher(assignmentId, user);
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
  ): Promise<TimeSlotResponseDto> {
    return this.timetable.changeLesson(slotId, dto, user);
  }

  @Delete('timeslots/:slotId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN)
  @ApiOperation({ summary: 'Delete a time slot (SCHOOL_ADMIN)' })
  deleteTimeSlot(
    @CurrentUser() user: AuthenticatedUser,
    @Param('slotId') slotId: string,
  ): Promise<void> {
    return this.timetable.removeLesson(slotId, user);
  }
}
