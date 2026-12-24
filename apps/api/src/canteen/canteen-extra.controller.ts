import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { DishesService } from './dishes.service';
import {
  CanteenStatsQueryDto,
  CreateDishDto,
  ListReservationsQueryDto,
  ReserveClassDto,
  ReserveClassResponseDto,
  ReserveDto,
  UpdateDishDto,
  UpdateReservationDto,
} from './dto/canteen-extra.dto';
import { CanteenStatsResponseDto, ReservationResponseDto } from './dto/reservation.dto';
import { ReservationsService } from './reservations.service';

/** G4 — Catalogue de plats + réservation de repas. */
@ApiTags('canteen')
@ApiBearerAuth()
@Controller('canteen')
export class CanteenExtraController {
  constructor(
    private readonly dishes: DishesService,
    private readonly reservations: ReservationsService,
  ) {}

  // ─── Dishes (catalogue) ──────────────────────────────────────────────────

  @Get('dishes')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  listDishes(@CurrentUser() u: AuthenticatedUser) {
    return this.dishes.list(u.tenantId!);
  }

  @Post('dishes')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  createDish(@CurrentUser() u: AuthenticatedUser, @Body() dto: CreateDishDto) {
    return this.dishes.create(u.tenantId!, dto);
  }

  @Patch('dishes/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  updateDish(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateDishDto,
    @Req() req: Request,
  ) {
    return this.dishes.update(u.tenantId!, id, dto, u, getRequestMeta(req));
  }

  @Delete('dishes/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  deleteDish(@CurrentUser() u: AuthenticatedUser, @Param('id') id: string, @Req() req: Request) {
    return this.dishes.remove(u.tenantId!, id, u, getRequestMeta(req));
  }

  // ─── Reservations ────────────────────────────────────────────────────────
  // NOTE: routes littérales (class, stats) déclarées AVANT :id (routing NestJS).

  @Get('reservations')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.PARENT)
  @ApiOperation({ summary: 'Repas avec régime, allergies et plats du jour à vérifier' })
  listReservations(
    @CurrentUser() u: AuthenticatedUser,
    @Query() query: ListReservationsQueryDto,
  ): Promise<ReservationResponseDto[]> {
    return this.reservations.list(u, query);
  }

  @Get('reservations/stats')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  @ApiOperation({ summary: 'Stats : repas/jour + répartition régimes' })
  stats(
    @CurrentUser() u: AuthenticatedUser,
    @Query() query: CanteenStatsQueryDto,
  ): Promise<CanteenStatsResponseDto> {
    return this.reservations.stats(u.tenantId!, query.from, query.to);
  }

  @Post('reservations')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.PARENT)
  reserve(@CurrentUser() u: AuthenticatedUser, @Body() dto: ReserveDto) {
    return this.reservations.reserve(u, dto);
  }

  @Post('reservations/class')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF)
  reserveClass(
    @CurrentUser() u: AuthenticatedUser,
    @Body() dto: ReserveClassDto,
  ): Promise<ReserveClassResponseDto> {
    return this.reservations.reserveClass(u, dto);
  }

  @Patch('reservations/:id')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.STAFF, UserRole.PARENT)
  setStatus(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateReservationDto,
  ) {
    return this.reservations.setStatus(u, id, dto.status);
  }
}
