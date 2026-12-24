import { Injectable } from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';

import { NotificationType } from '../notifications/dto/notification.dto';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import { NotificationsService } from '../notifications/notifications.service';
import { noticeFor, type AttendanceNotice } from './attendance-changes';
import { toDateColumn, writtenDay } from './classroom/calendar-day';
import { FamilyNoticesService, type Family } from './classroom/family-notices.service';

export interface StatusChange {
  studentId: string;
  from: AttendanceStatus | null;
  to: AttendanceStatus;
}

/** What a class recorded for a day. */
export interface SheetKey {
  tenantId: string;
  /** Null for a line recorded without a class. */
  classId: string | null;
  day: string;
}

interface Notice extends StatusChange {
  kind: AttendanceNotice;
}

interface NoticeText {
  title: string;
  body: string;
}

function lateText(studentName: string, day: string): NoticeText {
  return {
    title: `Retard signalé pour ${studentName}`,
    body: `${studentName} est arrivé(e) en retard le ${day}.`,
  };
}

function correctionText(studentName: string, day: string, { from, to }: StatusChange): NoticeText {
  if (from === AttendanceStatus.LATE) {
    return {
      title: `${studentName} est finalement à l'heure`,
      body: `Le retard signalé pour le ${day} est annulé : ${studentName} est arrivé(e) à l'heure.`,
    };
  }
  const isLate = to === AttendanceStatus.LATE;
  return {
    title: `${studentName} est finalement présent(e)`,
    body: `L'absence signalée pour le ${day} est annulée : ${studentName} est ${
      isLate ? 'arrivé(e) en retard' : 'bien présent(e)'
    }.`,
  };
}

/** Tells the parents what a saved sheet changed for their child, and nothing else. */
@Injectable()
export class AttendanceNoticesService {
  constructor(
    private readonly families: FamilyNoticesService,
    private readonly fanout: NotificationFanoutService,
    private readonly notifications: NotificationsService,
  ) {}

  /** To call once the sheet is written. Returns at once. */
  schedule({ tenantId, classId, day }: SheetKey, changes: readonly StatusChange[]): void {
    const notices = new Map<string, Notice>();
    for (const change of changes) {
      const kind = noticeFor(change.from, change.to);
      if (kind) notices.set(change.studentId, { ...change, kind });
    }
    const tell = async (family: Family) => {
      const notice = notices.get(family.studentId);
      if (notice) await this.tell(tenantId, day, family, notice);
    };
    // The parents of a class hear of a correction last; the other classes do not wait for them.
    this.families.schedule(tenantId, [...notices.keys()], tell, `attendance:${classId}:${day}`);
  }

  private async tell(
    tenantId: string,
    day: string,
    { parentUserId, studentId, studentName }: Family,
    { kind, ...change }: Notice,
  ): Promise<void> {
    if (kind === 'absence') {
      const date = toDateColumn(day);
      const isJustified = change.to === AttendanceStatus.EXCUSED;
      await this.fanout.fanoutAbsence(tenantId, parentUserId, studentName, date, isJustified);
      return;
    }

    const text =
      kind === 'late'
        ? lateText(studentName, writtenDay(day))
        : correctionText(studentName, writtenDay(day), change);
    // In the application only: the fan-out service has no e-mail or push for these two yet.
    await this.notifications.create(tenantId, {
      userId: parentUserId,
      type: NotificationType.ATTENDANCE,
      ...text,
      data: { kind, studentId, date: day, href: '/absences' },
    });
  }
}
