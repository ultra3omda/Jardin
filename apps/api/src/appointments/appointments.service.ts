import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import {
  type Appointment,
  AppointmentStatus,
  type AppointmentType,
  type Prisma,
} from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { pageOf, type PageQueryDto } from '../student-health/shared/list-page';
import { childrenOf } from '../students/student-visibility';
import { AppointmentNotices } from './appointment-notices.service';
import { FREE, REACHED_FROM, REFUSALS, slotsFor, WORKS_HERE } from './appointment-rules';
import { type AppointmentRow, AppointmentViews, WITH_SLOT } from './appointment-views.service';
import type {
  AppointmentDto,
  AppointmentsPageDto,
  BookDto,
  CreateTypeDto,
} from './dto/appointments.dto';

const TRACED_AS: Record<AppointmentStatus, string> = {
  REQUESTED: 'requested',
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed',
  NO_SHOW: 'missed',
};

/** Whose appointment it was, and about what: what is left of it once its slot has another one. */
const partiesOf = ({ id, parentUserId, studentId, typeId }: Appointment) => ({
  appointmentId: id,
  parentUserId,
  studentId,
  typeId,
});

/**
 * Appointments between the families and the people of the school, from the
 * request to the end. The times on offer are in `AppointmentSlotsService`.
 */
@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly views: AppointmentViews,
    private readonly notices: AppointmentNotices,
    private readonly auditTrail: AuditTrailService,
  ) {}

  listTypes(tenantId: string): Promise<AppointmentType[]> {
    return this.prisma.appointmentType.findMany({
      where: { tenantId, deletedAt: null, active: true },
      orderBy: { name: 'asc' },
    });
  }

  createType(tenantId: string, dto: CreateTypeDto): Promise<AppointmentType> {
    return this.prisma.appointmentType.create({
      data: { id: createId(), tenantId, name: dto.name, durationMin: dto.durationMin },
    });
  }

  /**
   * The appointments of the agendas that a member of the team keeps: the next one
   * first, or the past ones from the latest.
   */
  async agenda(
    period: 'upcoming' | 'past',
    query: PageQueryDto,
    user: AuthenticatedUser,
  ): Promise<AppointmentsPageDto> {
    const now = new Date();
    const isPast = period === 'past';
    const where: Prisma.AppointmentWhereInput = {
      tenantId: user.tenantId!,
      slot: { ...slotsFor(user), endsAt: isPast ? { lte: now } : { gt: now } },
    };
    const { page, pageSize, skip } = pageOf(query);
    const [rows, total] = await Promise.all([
      this.prisma.appointment.findMany({
        where,
        include: WITH_SLOT,
        orderBy: [{ slot: { startsAt: isPast ? 'desc' : 'asc' } }, { id: 'asc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.appointment.count({ where }),
    ]);
    return { items: await this.views.of(rows, user), total, page, pageSize };
  }

  /** Those of a parent: the next one first, then the past from the latest. */
  async listMine(parent: AuthenticatedUser): Promise<AppointmentDto[]> {
    const rows = await this.prisma.appointment.findMany({
      where: { tenantId: parent.tenantId!, parentUserId: parent.id },
      include: WITH_SLOT,
      orderBy: [{ slot: { startsAt: 'asc' } }, { id: 'asc' }],
    });
    const now = new Date();
    const upcoming = rows.filter(({ slot }) => slot.endsAt > now);
    const past = rows.filter(({ slot }) => slot.endsAt <= now).reverse();
    return this.views.of([...upcoming, ...past], parent);
  }

  async book(dto: BookDto, parent: AuthenticatedUser): Promise<AppointmentDto> {
    const tenantId = parent.tenantId!;
    await this.assertMayAsk(dto, parent);
    const request = {
      tenantId,
      typeId: dto.typeId,
      parentUserId: parent.id,
      studentId: dto.studentId ?? null,
      status: AppointmentStatus.REQUESTED,
      note: dto.note ?? null,
    };
    const booked = await this.prisma.$transaction(async (tx) => {
      const cancelled = await this.claim(tx, dto.slotId, tenantId);
      // The one that was cancelled leaves its row to this one: a slot has only one.
      const created = await tx.appointment.upsert({
        where: { slotId: dto.slotId },
        create: { id: createId(), slotId: dto.slotId, ...request },
        update: { id: createId(), createdAt: new Date(), ...request },
        include: WITH_SLOT,
      });
      await this.trace(tx, created, parent, cancelled && { replaces: partiesOf(cancelled) });
      return created;
    });
    return this.told(booked, parent);
  }

  /** By the team. A teacher only reaches the appointments of their own agenda. */
  async setStatus(
    id: string,
    status: AppointmentStatus,
    user: AuthenticatedUser,
  ): Promise<AppointmentDto> {
    const found = await this.prisma.appointment.findFirst({
      where: { id, tenantId: user.tenantId!, slot: slotsFor(user) },
      include: WITH_SLOT,
    });
    if (!found) throw new NotFoundException(REFUSALS.appointmentNotFound);
    return this.become(status, found, user);
  }

  async cancelOwn(id: string, parent: AuthenticatedUser): Promise<AppointmentDto> {
    const found = await this.prisma.appointment.findFirst({
      where: { id, tenantId: parent.tenantId!, parentUserId: parent.id },
      include: WITH_SLOT,
    });
    if (!found) throw new NotFoundException(REFUSALS.appointmentNotFound);
    if (found.slot.startsAt <= new Date()) throw new ConflictException(REFUSALS.appointmentPast);
    return this.become(AppointmentStatus.CANCELLED, found, parent);
  }

  private async assertMayAsk(dto: BookDto, parent: AuthenticatedUser): Promise<void> {
    const tenantId = parent.tenantId!;
    const type = await this.prisma.appointmentType.findFirst({
      where: { id: dto.typeId, tenantId, active: true, deletedAt: null },
      select: { id: true },
    });
    if (!type) throw new NotFoundException(REFUSALS.typeNotFound);
    if (!dto.studentId) return;
    const child = await this.prisma.student.findFirst({
      where: { id: dto.studentId, tenantId, deletedAt: null, ...childrenOf(parent.id) },
      select: { id: true },
    });
    if (!child) throw new ForbiddenException(REFUSALS.notYourChild);
  }

  /**
   * Two families may press at the same moment: the slot is taken once.
   *
   * @returns the cancelled appointment that the slot still held.
   */
  private async claim(
    tx: Prisma.TransactionClient,
    slotId: string,
    tenantId: string,
  ): Promise<Appointment | null> {
    const slot = await tx.appointmentSlot.findFirst({
      where: { id: slotId, tenantId, ...FREE },
      select: { staffUserId: true, startsAt: true, appointment: true },
    });
    const host =
      slot &&
      (await tx.user.findFirst({
        where: { id: slot.staffUserId, tenantId, ...WORKS_HERE },
        select: { id: true },
      }));
    if (!host) throw new ConflictException(REFUSALS.slotNotAvailable);
    if (slot.startsAt <= new Date()) throw new ConflictException(REFUSALS.slotInPast);
    const { count } = await tx.appointmentSlot.updateMany({
      where: { id: slotId, tenantId, isBooked: false },
      data: { isBooked: true },
    });
    if (count === 0) throw new ConflictException(REFUSALS.slotNotAvailable);
    return slot.appointment;
  }

  /**
   * The same request sent twice changes nothing the second time, and nobody is
   * told again. Only the first of two people who decide at the same time does.
   */
  private async become(
    status: AppointmentStatus,
    found: AppointmentRow,
    actor: AuthenticatedUser,
  ): Promise<AppointmentDto> {
    const { id, tenantId, slotId } = found;
    const changed = { ...found, status };
    const isChanged = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.appointment.updateMany({
        where: { id, tenantId, status: { in: REACHED_FROM[status] } },
        data: { status },
      });
      if (count === 0) return false;
      if (status === AppointmentStatus.CANCELLED) {
        await tx.appointmentSlot.updateMany({
          where: { id: slotId, tenantId },
          data: { isBooked: false },
        });
      }
      await this.trace(tx, changed, actor, { from: found.status });
      return true;
    });
    if (isChanged) return this.told(changed, actor);

    const { status: current } = await this.prisma.appointment.findFirstOrThrow({
      where: { id, tenantId },
      select: { status: true },
    });
    if (current !== status) throw new ConflictException(REFUSALS.appointmentClosed);
    const [unchanged] = await this.views.of([changed], actor);
    return unchanged!;
  }

  private trace(
    tx: Prisma.TransactionClient,
    row: AppointmentRow,
    actor: AuthenticatedUser,
    details: Prisma.InputJsonObject | null,
  ): Promise<void> {
    const event = {
      action: `appointment.${TRACED_AS[row.status]}`,
      resource: 'appointment',
      metadata: {
        ...partiesOf(row),
        slotId: row.slotId,
        staffUserId: row.slot.staffUserId,
        startsAt: row.slot.startsAt.toISOString(),
        ...details,
      },
    };
    return this.auditTrail.record(event, actor, {}, tx);
  }

  private async told(row: AppointmentRow, actor: AuthenticatedUser): Promise<AppointmentDto> {
    const [appointment] = await this.views.of([row], actor);
    this.notices.tell(appointment!, actor);
    return appointment!;
  }
}
