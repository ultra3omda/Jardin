import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { compareByName } from '../students/student-name-search';
import {
  FREE,
  keepsEveryAgenda,
  REFUSALS,
  slotsFor,
  TAKEN_BACK,
  WORKS_HERE,
} from './appointment-rules';
import { type Person, PERSON, slotView } from './appointment-views.service';
import type { AppointmentSlotDto, CreateSlotDto } from './dto/appointments.dto';

/** The times at which families may meet the people of the school. */
@Injectable()
export class AppointmentSlotsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditTrail: AuditTrailService,
  ) {}

  /** For whom this member of the team may open a slot. */
  async staff(user: AuthenticatedUser): Promise<Person[]> {
    const team = await this.team(user.tenantId!);
    return team
      .filter(({ id }) => keepsEveryAgenda(user) || id === user.id)
      .sort((a, b) => compareByName(a, b));
  }

  async open(dto: CreateSlotDto, user: AuthenticatedUser): Promise<AppointmentSlotDto> {
    const tenantId = user.tenantId!;
    const [startsAt, endsAt] = [new Date(dto.startsAt), new Date(dto.endsAt)];
    if (endsAt <= startsAt) throw new BadRequestException(REFUSALS.endBeforeStart);
    if (startsAt <= new Date()) throw new BadRequestException(REFUSALS.slotInPast);
    if (!keepsEveryAgenda(user) && dto.staffUserId !== user.id) {
      throw new ForbiddenException(REFUSALS.slotNotYours);
    }
    const host = await this.prisma.user.findFirst({
      where: { id: dto.staffUserId, tenantId, ...WORKS_HERE },
      select: PERSON,
    });
    if (!host) throw new NotFoundException(REFUSALS.staffNotFound);

    const slot = await this.prisma.$transaction(async (tx) => {
      // The button pressed twice: the second request waits, and finds the slot of the first.
      const turn = `agenda: ${host.id}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${turn}, 0))`;
      const sameTime = await tx.appointmentSlot.findFirst({
        where: {
          tenantId,
          staffUserId: host.id,
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
          NOT: TAKEN_BACK,
        },
        select: { id: true },
      });
      if (sameTime) throw new ConflictException(REFUSALS.slotOverlap);
      return tx.appointmentSlot.create({
        data: { id: createId(), tenantId, staffUserId: host.id, startsAt, endsAt },
      });
    });
    return slotView(slot, host);
  }

  /** The slots that can still be booked, but none of somebody who left the school. */
  async available(user: AuthenticatedUser): Promise<AppointmentSlotDto[]> {
    const team = new Map((await this.team(user.tenantId!)).map((person) => [person.id, person]));
    const slots = await this.prisma.appointmentSlot.findMany({
      where: {
        ...FREE,
        ...slotsFor(user),
        startsAt: { gt: new Date() },
      },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });
    return slots.flatMap((slot) => {
      const host = team.get(slot.staffUserId);
      return host ? [slotView(slot, host)] : [];
    });
  }

  async takeBack(id: string, user: AuthenticatedUser, meta: RequestMeta): Promise<void> {
    const slot = await this.prisma.appointmentSlot.findFirst({
      where: { id, ...slotsFor(user), NOT: TAKEN_BACK },
      select: { staffUserId: true, startsAt: true, appointment: { select: { id: true } } },
    });
    if (!slot) throw new NotFoundException(REFUSALS.slotNotFound);

    const free = { id, tenantId: user.tenantId!, isBooked: false };
    await this.prisma.$transaction(async (tx) => {
      // Deleting the slot would delete the cancelled appointment that the family still sees.
      const { count } = slot.appointment
        ? await tx.appointmentSlot.updateMany({ where: free, data: { isBooked: true } })
        : await tx.appointmentSlot.deleteMany({ where: free });
      if (count === 0) throw new ConflictException(REFUSALS.slotBooked);
      const { staffUserId, startsAt } = slot;
      const metadata = { slotId: id, staffUserId, startsAt: startsAt.toISOString() };
      const event = { action: 'appointment_slot.deleted', resource: 'appointment_slot', metadata };
      await this.auditTrail.record(event, user, meta, tx);
    });
  }

  private team(tenantId: string): Promise<Person[]> {
    return this.prisma.user.findMany({ where: { tenantId, ...WORKS_HERE }, select: PERSON });
  }
}
