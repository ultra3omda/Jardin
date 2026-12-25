import { isoDateIn } from '@ecole-saas/shared';
import { Injectable, Logger } from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';

import { errorKind } from '../common/logger/error-kind';
import { PrismaService } from '../common/prisma/prisma.service';
import { fullName, PUPIL_NAME } from '../student-health/shared/pupil-entries';
import type { NoticeOf } from './delivery/notice';
import { NoticeDeliveryService } from './delivery/notice-delivery.service';

/** Fees have no currency of their own, and an invoice is in dinars unless it says otherwise. */
const SCHOOL_CURRENCY = 'TND';

/**
 * One method per thing that happens at school, for the services it happens in.
 *
 * They say who has to know and what happened; the words, the language and the
 * channels are the business of {@link NoticeDeliveryService}. None of them
 * throws, nor waits for a mail to leave: the caller has done its work already.
 */
@Injectable()
export class NotificationFanoutService {
  private readonly logger = new Logger(NotificationFanoutService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly delivery: NoticeDeliveryService,
  ) {}

  /** New direct message received. */
  fanoutMessage(
    tenantId: string,
    recipientUserId: string,
    senderName: string,
    conversationId: string,
  ): Promise<void> {
    return this.delivery.tell(tenantId, recipientUserId, {
      subject: 'message',
      sender: senderName,
      conversationId,
    });
  }

  /** A grade was published for a student, or the one they had was corrected. */
  fanoutGrade(
    tenantId: string,
    parentUserId: string,
    studentName: string,
    subjectName: string,
    periodName?: string,
    isCorrection = false,
  ): Promise<void> {
    return this.delivery.tell(tenantId, parentUserId, {
      subject: 'grade',
      student: studentName,
      course: subjectName,
      period: periodName,
      isCorrection,
    });
  }

  /** An absence was recorded for a student. `date` is a day of the calendar. */
  fanoutAbsence(
    tenantId: string,
    parentUserId: string,
    studentName: string,
    date: Date | string,
    justified: boolean,
  ): Promise<void> {
    return this.delivery.tell(tenantId, parentUserId, {
      subject: 'absence',
      student: studentName,
      day: new Date(date),
      isExcused: justified,
    });
  }

  /** A late arrival was recorded for a student. */
  fanoutLateArrival(
    tenantId: string,
    parentUserId: string,
    studentName: string,
    date: Date | string,
  ): Promise<void> {
    return this.delivery.tell(tenantId, parentUserId, {
      subject: 'late-arrival',
      student: studentName,
      day: new Date(date),
    });
  }

  /** An absence or a late arrival the parents had heard of was a mistake. */
  fanoutAttendanceCorrection(
    tenantId: string,
    parentUserId: string,
    studentName: string,
    date: Date | string,
    { from, to }: { from: AttendanceStatus | null; to: AttendanceStatus },
  ): Promise<void> {
    return this.delivery.tell(tenantId, parentUserId, {
      subject: 'attendance-correction',
      student: studentName,
      day: new Date(date),
      was: from === AttendanceStatus.LATE ? 'late' : 'away',
      is: to === AttendanceStatus.LATE ? 'late' : 'present',
    });
  }

  /** A new invoice was issued. */
  fanoutInvoice(
    tenantId: string,
    parentUserId: string,
    studentName: string,
    amount: number,
    currency: string = SCHOOL_CURRENCY,
    invoiceId?: string,
  ): Promise<void> {
    return this.delivery.tell(tenantId, parentUserId, {
      subject: 'invoice',
      student: studentName,
      amount,
      currency,
      invoiceId,
    });
  }

  /**
   * A fee instalment is unpaid. The text says all there is to know about it, in
   * the language of the parent: no page of theirs lists the instalments.
   */
  async fanoutPaymentReminder(
    tenantId: string,
    parentUserId: string,
    _frenchText: string,
    installmentId: string,
  ): Promise<void> {
    const due = await this.instalmentDue(tenantId, installmentId);
    if (due) await this.delivery.tell(tenantId, parentUserId, due);
  }

  /** A new observation is visible to the parent. */
  fanoutObservation(
    tenantId: string,
    parentUserId: string,
    title: string,
    studentId: string,
  ): Promise<void> {
    return this.delivery.tell(tenantId, parentUserId, { subject: 'observation', title, studentId });
  }

  /** An activity report was published, visible to the parent. */
  fanoutActivityReport(
    tenantId: string,
    parentUserId: string,
    activityName: string,
    title: string,
    activityId: string,
  ): Promise<void> {
    return this.delivery.tell(tenantId, parentUserId, {
      subject: 'activity-report',
      activity: activityName,
      title,
      activityId,
    });
  }

  /** An appointment was asked for, confirmed or cancelled: told to the other side. */
  fanoutAppointment(
    tenantId: string,
    userId: string,
    appointment: Omit<NoticeOf<'appointment'>, 'subject'>,
  ): Promise<void> {
    return this.delivery.tell(tenantId, userId, { subject: 'appointment', ...appointment });
  }

  /** A discipline incident was recorded for a student. */
  fanoutDisciplineIncident(
    tenantId: string,
    parentUserId: string,
    studentName: string,
    severity: 'MINOR' | 'MAJOR' | 'SUSPENSION',
  ): Promise<void> {
    return this.delivery.tell(tenantId, parentUserId, {
      subject: 'discipline',
      student: studentName,
      severity,
    });
  }

  /** An infirmary visit ended in the student being sent home / an emergency. */
  fanoutInfirmaryVisit(
    tenantId: string,
    parentUserId: string,
    studentName: string,
    outcome: 'SENT_HOME' | 'EMERGENCY',
  ): Promise<void> {
    return this.delivery.tell(tenantId, parentUserId, {
      subject: 'infirmary',
      student: studentName,
      outcome,
    });
  }

  /** How many of these people a notice gets to, on their phone or by mail. */
  countReachable(tenantId: string, userIds: readonly string[]): Promise<number> {
    return this.delivery.countReachable(tenantId, userIds);
  }

  /**
   * The journal of a child can be read: told once for each day, however often
   * it is saved, in the list and on the phone.
   */
  fanoutJournal(
    tenantId: string,
    parentUserId: string,
    studentName: string,
    date: Date | string,
    studentId: string,
  ): Promise<void> {
    const day = new Date(date);
    return this.delivery.tellOfEvent(
      tenantId,
      parentUserId,
      { subject: 'journal', student: studentName, day, studentId },
      `journal-${studentId}-${isoDateIn('UTC', day)}`,
    );
  }

  private async instalmentDue(
    tenantId: string,
    installmentId: string,
  ): Promise<NoticeOf<'payment-reminder'> | null> {
    try {
      const due = await this.prisma.feeInstallment.findFirst({
        where: { id: installmentId, tenantId },
        select: {
          label: true,
          amount: true,
          dueDate: true,
          assignment: {
            select: {
              feeType: { select: { name: true } },
              student: { select: PUPIL_NAME },
            },
          },
        },
      });
      if (!due) return null;
      const { feeType, student } = due.assignment;
      return {
        subject: 'payment-reminder',
        fee: feeType.name,
        instalment: due.label,
        student: fullName(student),
        amount: Number(due.amount),
        currency: SCHOOL_CURRENCY,
        dueDay: due.dueDate,
        installmentId,
      };
    } catch (err) {
      this.logger.error(`payment reminder not written: ${errorKind(err)}`);
      return null;
    }
  }
}
