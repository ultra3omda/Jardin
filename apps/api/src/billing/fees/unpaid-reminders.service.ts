import { Injectable } from '@nestjs/common';
import { SmsStatus } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import { SmsLogService } from '../../common/sms/sms-log.service';
import { SmsService } from '../../common/sms/sms.service';
import { NotificationFanoutService } from '../../notifications/notification-fanout.service';

/** G2 — Reminds the families of what is past due. */
@Injectable()
export class UnpaidRemindersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fanout: NotificationFanoutService,
    private readonly sms: SmsService,
    private readonly smsLog: SmsLogService,
  ) {}

  /** Envoie un rappel notif + SMS aux parents des échéances ciblées. */
  async remindUnpaid(tenantId: string, installmentIds: string[]) {
    let sent = 0;
    for (const id of installmentIds) {
      const inst = await this.prisma.feeInstallment.findFirst({
        where: { id, tenantId },
        include: {
          assignment: {
            include: {
              feeType: true,
              student: {
                select: {
                  firstName: true,
                  lastName: true,
                  parentRelations: {
                    where: { isPrimaryContact: true },
                    include: { parent: { select: { id: true, phone: true } } },
                  },
                },
              },
            },
          },
        },
      });
      if (!inst) continue;
      const rel = inst.assignment.student.parentRelations[0];
      if (!rel) continue;

      const studentName = `${inst.assignment.student.firstName} ${inst.assignment.student.lastName}`;
      const amount = Number(inst.amount).toFixed(3);
      const body = `Rappel: ${inst.assignment.feeType.name} (${inst.label}) de ${amount} TND pour ${studentName} est dû.`;

      await this.fanout.fanoutPaymentReminder(tenantId, rel.parent.id, body, id);

      const result = await this.sms.send(rel.parent.phone, body);
      const status: SmsStatus = result.success
        ? SmsStatus.SENT
        : result.skipped
          ? SmsStatus.SKIPPED
          : SmsStatus.FAILED;
      await this.smsLog.record({
        tenantId,
        to: rel.parent.phone,
        body,
        status,
        context: 'payment_reminder',
        relatedId: id,
      });
      sent++;
    }
    return { sent };
  }
}
