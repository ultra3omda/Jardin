import { Injectable, Logger } from '@nestjs/common';
import { AppointmentStatus, SmsStatus } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { errorKind } from '../common/logger/error-kind';
import { PrismaService } from '../common/prisma/prisma.service';
import { SmsLogService } from '../common/sms/sms-log.service';
import { type SmsResult, SmsService } from '../common/sms/sms.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import type { NoticeOf } from '../notifications/delivery/notice';
import { noticeText, withoutMarks } from '../notifications/delivery/notice-text';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import type { AppointmentDto } from './dto/appointments.dto';

type AppointmentNotice = NoticeOf<'appointment'>;

const SMS_CONTEXT = {
  confirmed: 'appointment_confirm',
  cancelled: 'appointment_cancel',
} as const;

/** What there is to tell. Of an appointment that is over, or whose day has passed: nothing. */
function eventOf({ status, slot }: AppointmentDto): AppointmentNotice['event'] | null {
  switch (status) {
    case AppointmentStatus.REQUESTED:
      return 'requested';
    case AppointmentStatus.CONFIRMED:
      return 'confirmed';
    case AppointmentStatus.CANCELLED:
      return slot.startsAt > new Date() ? 'cancelled' : null;
    default:
      return null;
  }
}

/** Keeps both sides of an appointment informed of what the other one does. */
@Injectable()
export class AppointmentNotices {
  private readonly logger = new Logger(AppointmentNotices.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly fanout: NotificationFanoutService,
    private readonly sms: SmsService,
    private readonly smsLog: SmsLogService,
  ) {}

  /** Once the request is over. Whoever did it knows already. */
  tell(appointment: AppointmentDto, actor: AuthenticatedUser): void {
    const event = eventOf(appointment);
    if (!event) return;
    this.tenantContext.runDetached(async () => {
      try {
        await this.tellBoth(event, appointment, actor);
      } catch (err) {
        this.logger.error(`appointment ${event} not told id=${appointment.id}: ${errorKind(err)}`);
      }
    });
  }

  private async tellBoth(
    event: AppointmentNotice['event'],
    { id, slot, ...appointment }: AppointmentDto,
    actor: AuthenticatedUser,
  ): Promise<void> {
    const tenantId = actor.tenantId!;
    const about = { event, at: slot.startsAt, appointmentId: id };
    if (slot.staffUserId !== actor.id) {
      await this.fanout.fanoutAppointment(tenantId, slot.staffUserId, {
        ...about,
        other: appointment.parentName ?? '',
        student: appointment.studentName ?? undefined,
        reason: appointment.typeName ?? undefined,
      });
    }
    if (appointment.parentUserId !== actor.id) {
      const notice = { ...about, other: slot.staffName ?? '' };
      await this.fanout.fanoutAppointment(tenantId, appointment.parentUserId, notice);
      if (event !== 'requested') {
        await this.text(tenantId, appointment.parentUserId, { ...notice, event });
      }
    }
  }

  /** The family may be on its way: a message on the phone does not wait for the app to be opened. */
  private async text(
    tenantId: string,
    parentUserId: string,
    notice: Omit<AppointmentNotice, 'subject'> & { event: keyof typeof SMS_CONTEXT },
  ): Promise<void> {
    const parent = await this.prisma.user.findFirst({
      where: { id: parentUserId, tenantId, deletedAt: null },
      select: { phone: true, locale: true, tenant: { select: { timezone: true } } },
    });
    if (!parent?.tenant) return;
    const words = noticeText(
      { subject: 'appointment', ...notice },
      { locale: parent.locale, timeZone: parent.tenant.timezone },
    );
    const body = withoutMarks(words.body);
    const sent = await this.sms.send(parent.phone, body);
    await this.smsLog.record({
      tenantId,
      to: parent.phone,
      body,
      status: smsStatusOf(sent),
      context: SMS_CONTEXT[notice.event],
      relatedId: notice.appointmentId,
    });
  }
}

function smsStatusOf({ success, skipped }: SmsResult): SmsStatus {
  if (success) return SmsStatus.SENT;
  return skipped ? SmsStatus.SKIPPED : SmsStatus.FAILED;
}
