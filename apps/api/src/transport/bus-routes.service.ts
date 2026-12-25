import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { realChanges } from '../student-health/shared/entry-trace';
import { CURRENT_STUDENT } from '../students/student-roster';
import type {
  BusRouteResponseDto,
  CreateBusRouteDto,
  CreateBusStopDto,
  ListBusRoutesResponseDto,
  UpdateBusRouteDto,
} from './dto/bus-route.dto';

/** The stops in order, and each child who rides the line once, whatever the directions. */
const WITH_STOPS_AND_PUPILS = {
  stops: { orderBy: { order: 'asc' } },
  assignments: {
    where: { deletedAt: null, student: CURRENT_STUDENT },
    select: { studentId: true },
    distinct: ['studentId'],
  },
} satisfies Prisma.BusRouteInclude;

type Row = Prisma.BusRouteGetPayload<{ include: typeof WITH_STOPS_AND_PUPILS }>;

/** The settings of a line whose content is traced: of the driver's phone, only the change is. */
const SHOWN_IN_TRACE = [
  'name',
  'driverName',
  'vehiclePlate',
  'departureTime',
  'returnTime',
  'status',
  'capacity',
];

export function busRouteNotFound(): NotFoundException {
  return new NotFoundException({
    code: 'BUS_ROUTE_NOT_FOUND',
    message: "Cette ligne de bus n'existe pas ou a été supprimée.",
  });
}

export function busStopNotFound(): NotFoundException {
  return new NotFoundException({
    code: 'BUS_STOP_NOT_FOUND',
    message: "Cet arrêt n'existe pas sur cette ligne ou a été supprimé.",
  });
}

@Injectable()
export class BusRoutesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(user: AuthenticatedUser): Promise<ListBusRoutesResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const where: Prisma.BusRouteWhereInput = { tenantId: user.tenantId, deletedAt: null };
    const [rows, total] = await Promise.all([
      this.prisma.busRoute.findMany({
        where,
        include: WITH_STOPS_AND_PUPILS,
        orderBy: { name: 'asc' },
      }),
      this.prisma.busRoute.count({ where }),
    ]);
    return { items: rows.map((r) => this.toResponse(r, user)), total };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<BusRouteResponseDto> {
    const row = await this.findRouteOrThrow(id, user);
    return this.toResponse(row, user);
  }

  async create(dto: CreateBusRouteDto, user: AuthenticatedUser): Promise<BusRouteResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const tenantId = user.tenantId;
    const routeId = createId();
    const stops = dto.stops ?? [];
    await this.prisma.$transaction(async (tx) => {
      await tx.busRoute.create({
        data: {
          id: routeId,
          tenantId,
          name: dto.name.trim(),
          driverName: dto.driverName ?? null,
          driverPhone: dto.driverPhone ?? null,
          vehiclePlate: dto.vehiclePlate ?? null,
          departureTime: dto.departureTime,
          returnTime: dto.returnTime ?? null,
          status: dto.status ?? 'ACTIVE',
          capacity: dto.capacity ?? null,
        },
      });
      if (stops.length > 0) {
        await tx.busStop.createMany({
          data: stops.map((s: CreateBusStopDto) => ({
            id: createId(),
            tenantId,
            routeId,
            name: s.name.trim(),
            order: s.order,
            pickupTime: s.pickupTime ?? null,
          })),
        });
      }
    });
    return this.getById(routeId, user);
  }

  async update(
    id: string,
    dto: UpdateBusRouteDto,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<BusRouteResponseDto> {
    const route = await this.findRouteOrThrow(id, user);
    const { driverName, driverPhone, vehiclePlate, departureTime, returnTime } = dto;
    const { status, capacity } = dto;
    // What was not sent is `undefined`: Prisma leaves it as it is.
    const data = {
      name: dto.name?.trim(),
      driverName,
      driverPhone,
      vehiclePlate,
      departureTime,
      returnTime,
      status,
      capacity,
    };
    const changes = realChanges(route, data, SHOWN_IN_TRACE);
    await this.prisma.$transaction(async (tx) => {
      await tx.busRoute.update({ where: { id }, data });
      if (changes.fields.length > 0) {
        const metadata = { routeId: id, name: route.name, ...changes };
        const event = { action: 'bus_route.updated', resource: 'bus_route', metadata };
        await this.audit.record(event, user, meta, tx);
      }
    });
    return this.getById(id, user);
  }

  /** The line goes with the seats of its pupils: they have no bus any more. */
  async remove(id: string, user: AuthenticatedUser, meta: RequestMeta = {}): Promise<void> {
    const { tenantId, name, assignments } = await this.findRouteOrThrow(id, user);
    const studentIds = assignments.map(({ studentId }) => studentId);
    const deletedAt = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.busRoute.update({ where: { id }, data: { deletedAt } });
      await tx.transportAssignment.updateMany({
        where: { tenantId, routeId: id, deletedAt: null },
        data: { deletedAt },
      });
      const metadata = { routeId: id, name, studentIds };
      const event = { action: 'bus_route.deleted', resource: 'bus_route', metadata };
      await this.audit.record(event, user, meta, tx);
    });
  }

  async addStop(
    routeId: string,
    dto: CreateBusStopDto,
    user: AuthenticatedUser,
  ): Promise<BusRouteResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    await this.findRouteOrThrow(routeId, user);
    await this.prisma.busStop.create({
      data: {
        id: createId(),
        tenantId: user.tenantId,
        routeId,
        name: dto.name.trim(),
        order: dto.order,
        pickupTime: dto.pickupTime ?? null,
      },
    });
    return this.getById(routeId, user);
  }

  /** The pupils who got on there keep their seat, without a stop. */
  async removeStop(
    routeId: string,
    stopId: string,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<BusRouteResponseDto> {
    const route = await this.findRouteOrThrow(routeId, user);
    const { tenantId } = route;
    const stop = route.stops.find(({ id }) => id === stopId);
    if (!stop) throw busStopNotFound();
    await this.prisma.$transaction(async (tx) => {
      const seats = await tx.transportAssignment.findMany({
        where: { tenantId, stopId, deletedAt: null, student: CURRENT_STUDENT },
        select: { studentId: true },
        distinct: ['studentId'],
      });
      const { count } = await tx.busStop.deleteMany({ where: { id: stopId, tenantId, routeId } });
      if (count === 0) throw busStopNotFound();
      const studentIds = seats.map(({ studentId }) => studentId);
      const metadata = { stopId, routeId, route: route.name, name: stop.name, studentIds };
      const event = { action: 'bus_stop.deleted', resource: 'bus_stop', metadata };
      await this.audit.record(event, user, meta, tx);
    });
    return this.getById(routeId, user);
  }

  private async findRouteOrThrow(id: string, user: AuthenticatedUser): Promise<Row> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.busRoute.findFirst({
      where: { id, tenantId: user.tenantId, deletedAt: null },
      include: WITH_STOPS_AND_PUPILS,
    });
    if (!row) throw busRouteNotFound();
    return row;
  }

  private toResponse(r: Row, { role }: AuthenticatedUser): BusRouteResponseDto {
    return {
      id: r.id,
      name: r.name,
      driverName: r.driverName,
      // A driver's own number: for the school, not for every family.
      driverPhone: role === UserRole.PARENT ? undefined : r.driverPhone,
      vehiclePlate: r.vehiclePlate,
      departureTime: r.departureTime,
      returnTime: r.returnTime,
      status: r.status,
      capacity: r.capacity,
      stops: r.stops.map((s) => ({
        id: s.id,
        name: s.name,
        order: s.order,
        pickupTime: s.pickupTime,
      })),
      assignmentCount: r.assignments.length,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }
}
