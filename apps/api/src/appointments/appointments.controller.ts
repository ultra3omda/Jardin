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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { PageQueryDto } from '../student-health/shared/list-page';
import { AppointmentSlotsService } from './appointment-slots.service';
import { AppointmentsService } from './appointments.service';
import {
  AppointmentDto,
  AppointmentSlotDto,
  AppointmentsPageDto,
  AppointmentStaffDto,
  BookDto,
  CreateSlotDto,
  CreateTypeDto,
  StatusDto,
} from './dto/appointments.dto';

/** G6 — Rendez-vous parents. */
@ApiTags('appointments')
@ApiBearerAuth()
@Controller('appointments')
export class AppointmentsController {
  constructor(
    private readonly service: AppointmentsService,
    private readonly slots: AppointmentSlotsService,
  ) {}

  // ─── Types ────────────────────────────────────────────────────────────────

  @Get('types')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.TEACHER, UserRole.PARENT)
  listTypes(@CurrentUser() u: AuthenticatedUser) {
    return this.service.listTypes(u.tenantId!);
  }

  @Post('types')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  createType(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateTypeDto) {
    return this.service.createType(u.tenantId!, dto);
  }

  // ─── Slots ────────────────────────────────────────────────────────────────

  @Get('staff')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.TEACHER)
  @ApiOperation({
    summary: 'The people the caller may open a slot for',
    description: 'The whole team; themselves only for a teacher.',
  })
  staff(@CurrentUser() u: AuthenticatedUser): Promise<AppointmentStaffDto[]> {
    return this.slots.staff(u);
  }

  @Post('slots')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.TEACHER)
  @ApiOperation({ summary: 'Crée un créneau' })
  createSlot(
    @CurrentUser() u: AuthenticatedUser,
    @Body() dto: CreateSlotDto,
  ): Promise<AppointmentSlotDto> {
    return this.slots.open(dto, u);
  }

  @Get('slots')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({
    summary: 'The free slots to come, the next one first',
    description: 'Those of the whole school; of their own agenda only for a teacher.',
  })
  availableSlots(@CurrentUser() u: AuthenticatedUser): Promise<AppointmentSlotDto[]> {
    return this.slots.available(u);
  }

  @Delete('slots/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.TEACHER)
  @ApiOperation({ summary: 'Takes back a slot that nobody has booked' })
  takeSlotBack(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Req() req: Request,
  ): Promise<void> {
    return this.slots.takeBack(id, u, getRequestMeta(req));
  }

  // ─── Parent ─────────────────────────────────────────────────────────────────

  @Get('mine')
  @Roles(UserRole.PARENT)
  mine(@CurrentUser() u: AuthenticatedUser): Promise<AppointmentDto[]> {
    return this.service.listMine(u);
  }

  @Post()
  @Roles(UserRole.PARENT)
  @ApiOperation({ summary: 'Réserve un créneau (anti double-booking)' })
  book(@CurrentUser() u: AuthenticatedUser, @Body() dto: BookDto): Promise<AppointmentDto> {
    return this.service.book(dto, u);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.PARENT)
  @ApiOperation({ summary: 'Cancels an appointment of their own, until its time comes' })
  cancelOwn(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string): Promise<AppointmentDto> {
    return this.service.cancelOwn(id, u);
  }

  // ─── Staff ──────────────────────────────────────────────────────────────────

  @Get()
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.TEACHER)
  @ApiOperation({
    summary: 'The appointments to come, the next one first',
    description: 'Of their own agenda only for a teacher.',
  })
  agenda(
    @CurrentUser() u: AuthenticatedUser,
    @Query() query: PageQueryDto,
  ): Promise<AppointmentsPageDto> {
    return this.service.agenda('upcoming', query, u);
  }

  @Get('past')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.TEACHER)
  @ApiOperation({
    summary: 'The appointments whose time has passed, the latest first',
    description: 'Of their own agenda only for a teacher.',
  })
  pastAgenda(
    @CurrentUser() u: AuthenticatedUser,
    @Query() query: PageQueryDto,
  ): Promise<AppointmentsPageDto> {
    return this.service.agenda('past', query, u);
  }

  @Patch(':id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.TEACHER)
  @ApiOperation({ summary: 'Confirme / annule / complète un rendez-vous' })
  setStatus(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: StatusDto,
  ): Promise<AppointmentDto> {
    return this.service.setStatus(id, dto.status, u);
  }
}
