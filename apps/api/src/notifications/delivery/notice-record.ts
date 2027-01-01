import { isoDateIn } from '@ecole-saas/shared';
import { NotificationType, type Prisma } from '@prisma/client';

import type { Notice } from './notice';

interface NoticeRecord {
  type: NotificationType;
  /** Read again by `destinationOf` to find what the notification is about. */
  data: Prisma.InputJsonObject;
}

/** What the list of notifications keeps of a notice, besides its text. */
export function recordOf(notice: Notice): NoticeRecord {
  switch (notice.subject) {
    case 'message':
      return record(NotificationType.MESSAGE, { conversationId: notice.conversationId });
    case 'announcement':
      return record(NotificationType.ANNOUNCEMENT, { announcementId: notice.announcementId });
    case 'grade':
      return record(NotificationType.GRADE, {
        studentName: notice.student,
        subjectName: notice.course,
        periodName: notice.period,
      });
    case 'absence':
      return record(NotificationType.ATTENDANCE, {
        studentName: notice.student,
        justified: notice.isExcused,
      });
    case 'late-arrival':
    case 'attendance-correction':
      return record(NotificationType.ATTENDANCE, { studentName: notice.student });
    case 'invoice':
      return record(NotificationType.INVOICE, {
        studentName: notice.student,
        amount: notice.amount,
        invoiceId: notice.invoiceId,
      });
    case 'invoices':
      return record(NotificationType.INVOICE, {
        studentName: notice.student,
        count: notice.count,
        amount: notice.total,
      });
    case 'payment-reminder':
      return record(NotificationType.PAYMENT_REMINDER, { studentId: notice.studentId });
    case 'observation':
      return record(NotificationType.OBSERVATION, { studentId: notice.studentId });
    case 'activity-report':
      return record(NotificationType.ACTIVITY_REPORT, { activityId: notice.activityId });
    case 'appointment':
      return record(NotificationType.APPOINTMENT, { appointmentId: notice.appointmentId });
    // No type of their own: `severity`, `outcome`, `kind`, `leaveId` and `payslipId` tell them apart.
    case 'discipline':
      return record(NotificationType.SYSTEM, {
        studentName: notice.student,
        severity: notice.severity,
      });
    case 'infirmary':
      return record(NotificationType.SYSTEM, {
        studentName: notice.student,
        outcome: notice.outcome,
      });
    case 'journal':
      return record(NotificationType.SYSTEM, {
        kind: 'journal',
        studentId: notice.studentId,
        date: isoDateIn('UTC', notice.day),
      });
    case 'leave':
      return record(NotificationType.SYSTEM, { leaveId: notice.leaveId });
    case 'payslip':
      return record(NotificationType.SYSTEM, { payslipId: notice.payslipId });
    case 'staff-account-closed':
      return record(NotificationType.SYSTEM, {
        kind: 'staff-account-closed',
        employeeId: notice.employeeId,
      });
  }
}

const record = (type: NotificationType, data: Prisma.InputJsonObject): NoticeRecord => ({
  type,
  data,
});
