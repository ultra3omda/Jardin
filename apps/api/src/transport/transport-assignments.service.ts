import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TransportDirection } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { createOrRevive, TWIN_SELECT } from '../student-health/shared/create-or-revive';
import { currentPupilOrThrow } from '../student-health/shared/current-pupil';
import { inOrder } from '../student-health/shared/list-page';
import {
  assertMayRead,
  fullName,
  pageByName,
  PUPIL_NAME,
  pupilFilter,
} from '../student-health/shared/pupil-entries';
import { busRouteNotFound, busStopNotFound } from './bus-routes.service';
import type {
  CreateTransportAssignmentDto,
  ListTransportAssignmentsQueryDto,
  ListTransportAssignmentsResponseDto,
  TransportAssignmentResponseDto,
  UpdateTransportAssignmentDto,
} from './dto/transport-assignment.dto';

const WITH_NAMES = {
  student: { select: PUPIL_NAME },
  route: { select: { name: true } },
  stop: { select: { name: true } },
} as const;

type Row = Prisma.TransportAssignmentGetPayload<{ include: typeof WITH_NAMES }>;

/** An assignment in force: not removed, on a line the school still runs. */
const LIVE = { deletedAt: null, route: { deletedAt: null } } as const;

const ALREADY_SEATED = {
  code: 'ASSIGNMENT_ALREADY_EXISTS',
  message: 'Cet élève a déjà une place sur cette ligne pour ce trajet.',
};

@Injectable()
export class TransportAssignmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: ListTransportAssignmentsQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListTransportAssignmentsResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const { tenantId } = user;
    const keys = await this.prisma.transportAssignment.findMany({
      where: {
        tenantId,
        ...LIVE,
        ...(query.routeId ? { routeId: query.routeId } : {}),
        ...(await pupilFilter(this.prisma, user, query)),
      },
      select: { id: true, student: WITH_NAMES.student },
    });
    const { ids, ...page } = pageByName(keys, query);
    const rows = await this.prisma.transportAssignment.findMany({
      where: { tenantId, id: { in: ids } },
      include: WITH_NAMES,
    });
    return { items: inOrder(ids, rows).map((r) => this.toResponse(r)), ...page };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<TransportAssignmentResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const row = await this.prisma.transportAssignment.findFirst({
      where: { id, tenantId: user.tenantId, ...LIVE },
      include: WITH_NAMES,
    });
    if (!row) throw new NotFoundException({ code: 'ASSIGNMENT_NOT_FOUND' });
    await assertMayRead(this.prisma, user, row.studentId);
    return this.toResponse(row);
  }

  async create(
    dto: CreateTransportAssignmentDto,
    user: AuthenticatedUser,
  ): Promise<TransportAssignmentResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const { tenantId } = user;
    await currentPupilOrThrow(this.prisma, tenantId, dto.studentId);
    const route = await this.prisma.busRoute.findFirst({
      where: { id: dto.routeId, tenantId, deletedAt: null },
      select: { id: true },
    });
    if (!route) throw busRouteNotFound();
    if (dto.stopId) {
      const stop = await this.prisma.busStop.findFirst({
        where: { id: dto.stopId, tenantId, routeId: dto.routeId },
        select: { id: true },
      });
      if (!stop) throw busStopNotFound();
    }
    const seat = {
      tenantId,
      studentId: dto.studentId,
      routeId: dto.routeId,
      direction: dto.direction ?? TransportDirection.BOTH,
    };
    const stopId = dto.stopId ?? null;
    const row = await this.prisma.$transaction(async (tx) =>
      createOrRevive({
        duplicate: ALREADY_SEATED,
        twin: await tx.transportAssignment.findFirst({ where: seat, select: TWIN_SELECT }),
        create: () =>
          tx.transportAssignment.create({
            data: { id: createId(), ...seat, stopId },
            include: WITH_NAMES,
          }),
        revive: (id) =>
          tx.transportAssignment.updateMany({
            where: { id, tenantId, deletedAt: { not: null } },
            data: { stopId, createdAt: new Date(), deletedAt: null },
          }),
        read: (id) =>
          tx.transportAssignment.findFirstOrThrow({
            where: { id, tenantId },
            include: WITH_NAMES,
          }),
      }),
    );
    return this.toResponse(row);
  }

  async update(
    id: string,
    dto: UpdateTransportAssignmentDto,
    user: AuthenticatedUser,
  ): Promise<TransportAssignmentResponseDto> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.transportAssignment.findFirst({
      where: { id, tenantId: user.tenantId, ...LIVE },
    });
    if (!existing) throw new NotFoundException({ code: 'ASSIGNMENT_NOT_FOUND' });
    if (dto.stopId !== undefined && dto.stopId !== null) {
      const stop = await this.prisma.busStop.findFirst({
        where: { id: dto.stopId, tenantId: user.tenantId, routeId: existing.routeId },
        select: { id: true },
      });
      if (!stop) throw busStopNotFound();
    }
    const { direction } = dto;
    const row = await this.prisma.$transaction(async (tx) => {
      if (direction && direction !== existing.direction) {
        await this.freeSeat(tx, { ...existing, direction });
      }
      return tx.transportAssignment.update({
        where: { id },
        data: {
          ...(dto.stopId !== undefined ? { stopId: dto.stopId } : {}),
          ...(direction !== undefined ? { direction } : {}),
        },
        include: WITH_NAMES,
      });
    });
    return this.toResponse(row);
  }

  /**
   * One assignment per pupil, line and direction, removed ones included: a
   * removed one gives up its place to the assignment that takes its direction.
   */
  private async freeSeat(
    tx: Prisma.TransactionClient,
    seat: Pick<Row, 'tenantId' | 'studentId' | 'routeId' | 'direction'>,
  ): Promise<void> {
    const { tenantId, studentId, routeId, direction } = seat;
    const twin = await tx.transportAssignment.findFirst({
      where: { tenantId, studentId, routeId, direction },
      select: TWIN_SELECT,
    });
    if (!twin) return;
    if (!twin.deletedAt) throw new BadRequestException(ALREADY_SEATED);
    await tx.transportAssignment.deleteMany({
      where: { id: twin.id, tenantId, deletedAt: { not: null } },
    });
  }

  async remove(id: string, user: AuthenticatedUser): Promise<void> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const existing = await this.prisma.transportAssignment.findFirst({
      where: { id, tenantId: user.tenantId, ...LIVE },
    });
    if (!existing) throw new NotFoundException({ code: 'ASSIGNMENT_NOT_FOUND' });
    await this.prisma.transportAssignment.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }

  private toResponse(r: Row): TransportAssignmentResponseDto {
    return {
      id: r.id,
      studentId: r.studentId,
      studentName: fullName(r.student),
      routeId: r.routeId,
      routeName: r.route.name,
      stopId: r.stopId,
      stopName: r.stop ? r.stop.name : null,
      direction: r.direction,
      createdAt: r.createdAt.toISOString(),
    };
  }
}
