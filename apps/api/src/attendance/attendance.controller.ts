import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { AttendanceRecorderService } from './attendance-recorder.service';
import { AttendanceService } from './attendance.service';
import {
  AttendanceDayQueryDto,
  AttendanceHistoryQueryDto,
  AttendanceResponseDto,
  AttendanceSheetDto,
  BulkAttendanceDto,
  ListAttendanceResponseDto,
  MyChildrenAttendanceResponseDto,
  UpdateAttendanceDto,
} from './dto/attendance.dto';

@ApiTags('attendance')
@ApiBearerAuth('access-token')
@Controller('attendance')
export class AttendanceController {
  constructor(
    private readonly service: AttendanceService,
    private readonly recorder: AttendanceRecorderService,
  ) {}

  @Get('my-children')
  @Roles(UserRole.PARENT)
  @ApiOperation({ summary: "PARENT — recent attendance for the parent's children (read-only)" })
  myChildren(
    @Query() query: AttendanceHistoryQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<MyChildrenAttendanceResponseDto> {
    return this.service.myChildrenAttendance(user, query);
  }

  @Get('sheet')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  @ApiOperation({ summary: 'Roll-call sheet: the pupils of a class and what is recorded that day' })
  sheet(
    @Query() query: AttendanceDayQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AttendanceSheetDto> {
    return this.service.sheet(query, user);
  }

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF)
  @ApiOperation({ summary: 'List attendance by class and date (V9)' })
  list(
    @Query() query: AttendanceDayQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<ListAttendanceResponseDto> {
    return this.service.listByClassAndDate(query, user);
  }

  @Post('bulk')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Save the attendance of a class for a day (writes only what changed)' })
  bulkUpsert(
    @Body() dto: BulkAttendanceDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<AttendanceResponseDto[]> {
    return this.recorder.saveSheet(dto, user, getRequestMeta(req));
  }

  @Patch(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Update a single attendance record (V9)' })
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAttendanceDto,
    @CurrentUser() user: AuthenticatedUser,
    @Req() req: Request,
  ): Promise<AttendanceResponseDto> {
    return this.recorder.correctLine(id, dto, user, getRequestMeta(req));
  }
}
