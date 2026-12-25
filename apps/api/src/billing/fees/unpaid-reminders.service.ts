import { Injectable } from '@nestjs/common';
import { FeeAssignmentStatus, Prisma } from '@prisma/client';

import { toDateColumn } from '../../attendance/classroom/calendar-day';
import { FamilyNoticesService } from '../../attendance/classroom/family-notices.service';
import { schoolOf } from '../../attendance/classroom/school-checks';
import { todayAt } from '../../attendance/classroom/school-clock';
import { waitForTurn } from '../../attendance/classroom/turn';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../../auth/utils/request-meta.utils';
import { AuditTrailService } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { RemindersDto } from './dto/unpaid.dto';
import { holdAssignments } from './held-assignments';
import { invoicedEvent, invoiceInstalments } from './invoice-instalments';
import { LONG_WRITE } from './long-write';
import {
  planReminders,
  type RemindedParent,
  type Reminder,
  type ReminderPlan,
  REMINDERS_SENT,
} from './reminder-plan';
import { ReminderMessagesService } from './reminder-messages.service';

/** G2 — Reminds the families of what is past due, and of nothing else. */
@Injectable()
export class UnpaidRemindersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
    private readonly families: FamilyNoticesService,
    private readonly messages: ReminderMessagesService,
  ) {}

  /**
   * One message per parent and pupil, which leaves after the answer. What it speaks of is
   * invoiced first, so that the parents find it in their app. A second request within a
   * day changes nothing: it waits for the first, then finds its trace. Only a family that
   * nothing got to is reminded again, as soon as something does.
   */
  async remind(
    user: AuthenticatedUser,
    installmentIds: readonly string[],
    meta: RequestMeta,
  ): Promise<RemindersDto> {
    const tenantId = schoolOf(user);
    const wanted = new Set(installmentIds);
    const plan = await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, `fee-reminders:${tenantId}`);
      const held = await holdAssignments(tx, tenantId, {
        status: { not: FeeAssignmentStatus.CANCELLED },
        installments: { some: { id: { in: [...wanted] } } },
      });
      const today = toDateColumn(await todayAt(tx, tenantId));
      const reaches = (parent: RemindedParent) => this.messages.reaches(parent);
      const planned = await planReminders(tx, tenantId, held, { wanted, today, reaches });
      if (planned.reminders.length === 0) return planned;

      const invoiced = await invoiceInstalments(tx, tenantId, held, idsOf(planned));
      if (invoiced.length > 0) await this.audit.record(invoicedEvent(invoiced), user, meta, tx);
      const summary = this.summaryOf(planned);
      await this.audit.record(remindersEvent(planned, summary), user, meta, tx);
      return planned;
    }, LONG_WRITE);
    this.writeTo(tenantId, plan.reminders);
    return this.summaryOf(plan);
  }

  private summaryOf({ reminders, outOfReach, withoutParent, skipped }: ReminderPlan): RemindersDto {
    const reached = reminders.filter(({ isReached }) => isReached);
    const withoutPhone = reached.filter(({ parents }) => !parents.some(({ phone }) => !!phone));
    return {
      sent: reached.length,
      withoutPhone: this.messages.isTexting ? withoutPhone.length : 0,
      outOfReach,
      withoutParent,
      skipped,
    };
  }

  private writeTo(tenantId: string, reminders: readonly Reminder[]): void {
    const byPupil = new Map(reminders.map((reminder) => [reminder.studentId, reminder]));
    this.families.schedule(
      tenantId,
      [...byPupil.keys()],
      async ({ parentUserId, studentId, studentName }) => {
        const { parents, dues } = byPupil.get(studentId)!;
        if (!parents.some(({ id }) => id === parentUserId)) return;
        await this.messages.send(tenantId, parentUserId, { studentId, studentName, dues });
      },
    );
  }
}

const idsOf = ({ reminders }: ReminderPlan): Set<string> =>
  new Set(reminders.flatMap(({ dues }) => dues.map(({ instalment }) => instalment.id)));

/** What was tried: `studentIds` holds those whose parents were written to, reached or not. */
function remindersEvent(plan: ReminderPlan, summary: RemindersDto) {
  const dues = plan.reminders.flatMap((reminder) => reminder.dues);
  const metadata = {
    ...summary,
    outOfReach: plan.outOfReach.map(({ id }) => id),
    withoutParent: plan.withoutParent.map(({ id }) => id),
    skipped: { ...plan.skipped },
    amount: totalOf(dues.map(({ instalment }) => instalment.left)),
    studentIds: plan.reminders.map(({ studentId }) => studentId),
    installmentIds: dues.map(({ instalment }) => instalment.id),
  };
  return { action: REMINDERS_SENT, resource: 'fee_installment', metadata };
}

const totalOf = (amounts: readonly Prisma.Decimal[]): number =>
  amounts.reduce((sum, amount) => sum.add(amount), new Prisma.Decimal(0)).toNumber();
