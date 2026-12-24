import { Injectable } from '@nestjs/common';
import { type Appointment, AppointmentStatus, type Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { REACHED_FROM } from './appointment-rules';
import type { AppointmentRow } from './appointment-views.service';

/** Whoever books, answers, cancels or leaves. */
export type Actor = Pick<AuthenticatedUser, 'id' | 'tenantId' | 'role'>;

const TRACED_AS: Record<AppointmentStatus, string> = {
  REQUESTED: 'requested',
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed',
  NO_SHOW: 'missed',
};

/** Whose appointment it was, and about what: what is left of it once its slot has another one. */
export const partiesOf = ({ id, parentUserId, studentId, typeId }: Appointment) => ({
  appointmentId: id,
  parentUserId,
  studentId,
  typeId,
});

/** What happens to an appointment, written together with its trace. */
@Injectable()
export class AppointmentChanges {
  constructor(private readonly auditTrail: AuditTrailService) {}

  /**
   * Only the first of two people who decide at the same time changes anything.
   *
   * @returns whether the appointment could still become that.
   */
  async become(
    tx: Prisma.TransactionClient,
    status: AppointmentStatus,
    found: AppointmentRow,
    actor: Actor,
  ): Promise<boolean> {
    const { id, tenantId, slotId } = found;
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
    await this.trace(tx, { ...found, status }, actor, { from: found.status });
    return true;
  }

  trace(
    tx: Prisma.TransactionClient,
    row: AppointmentRow,
    actor: Actor,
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
}
