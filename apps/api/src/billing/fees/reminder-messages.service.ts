import { Injectable } from '@nestjs/common';
import { Prisma, SmsStatus } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';
import { SmsLogService } from '../../common/sms/sms-log.service';
import { type SmsResult, SmsService } from '../../common/sms/sms.service';
import type { NoticeOf } from '../../notifications/delivery/notice';
import { noticeText, withoutMarks } from '../../notifications/delivery/notice-text';
import { isWithinReach } from '../../notifications/delivery/within-reach';
import { NotificationFanoutService } from '../../notifications/notification-fanout.service';
import { FEE_CURRENCY } from './invoice-instalments';
import type { Due, RemindedParent } from './reminder-plan';

type ReminderNotice = NoticeOf<'payment-reminder'>;

/** A longer list costs several messages and is hard to read: the total says it. */
const LONGEST_SMS_LIST = 3;

/** Tells one parent what is past due for one pupil: in the app, by mail and push, and by SMS. */
@Injectable()
export class ReminderMessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fanout: NotificationFanoutService,
    private readonly sms: SmsService,
    private readonly smsLog: SmsLogService,
  ) {}

  /** Whether a text message goes with the reminder, for a parent whose number is known. */
  get isTexting(): boolean {
    return this.sms.isConfigured;
  }

  /** Whether something gets to this parent, beside what they read when they open Klasso. */
  reaches(parent: RemindedParent): boolean {
    return isWithinReach(parent) || (this.isTexting && !!parent.phone);
  }

  async send(
    tenantId: string,
    parentUserId: string,
    { studentId, studentName, dues }: { studentId: string; studentName: string; dues: Due[] },
  ): Promise<void> {
    const total = dues.reduce((sum, { instalment }) => sum.add(instalment.left), NOTHING);
    const reminder = {
      student: studentName,
      studentId,
      total: total.toNumber(),
      currency: FEE_CURRENCY,
      dues: dues.map(({ fee, instalment: { label, left, dueDate } }) => ({
        fee,
        instalment: label,
        amount: left.toNumber(),
        dueDay: dueDate,
      })),
    };
    await this.fanout.fanoutPaymentReminder(tenantId, parentUserId, reminder);
    await this.text(tenantId, parentUserId, { subject: 'payment-reminder', ...reminder });
  }

  /** In the language of the parent. What the provider made of it is kept with the message. */
  private async text(
    tenantId: string,
    parentUserId: string,
    notice: ReminderNotice,
  ): Promise<void> {
    const parent = await this.prisma.user.findFirst({
      where: { id: parentUserId, tenantId, deletedAt: null },
      select: { phone: true, locale: true, tenant: { select: { timezone: true } } },
    });
    if (!parent?.tenant) return;
    const words = noticeText(notice, { locale: parent.locale, timeZone: parent.tenant.timezone });
    const isShort = notice.dues.length <= LONGEST_SMS_LIST;
    const body = withoutMarks(isShort ? words.body : words.discreet.body);
    const sent = await this.sms.send(parent.phone, body);
    await this.smsLog.record({
      tenantId,
      to: parent.phone,
      body,
      status: smsStatusOf(sent),
      context: 'payment_reminder',
      relatedId: notice.studentId,
    });
  }
}

const NOTHING = new Prisma.Decimal(0);

function smsStatusOf({ success, skipped }: SmsResult): SmsStatus {
  if (success) return SmsStatus.SENT;
  return skipped ? SmsStatus.SKIPPED : SmsStatus.FAILED;
}
