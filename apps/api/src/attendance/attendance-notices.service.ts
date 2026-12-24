import { Injectable } from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';

import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import { noticeFor, type AttendanceNotice } from './attendance-changes';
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

/** Tells the parents what a saved sheet changed for their child, and nothing else. */
@Injectable()
export class AttendanceNoticesService {
  constructor(
    private readonly families: FamilyNoticesService,
    private readonly fanout: NotificationFanoutService,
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

  private tell(
    tenantId: string,
    day: string,
    { parentUserId, studentName }: Family,
    { kind, ...change }: Notice,
  ): Promise<void> {
    switch (kind) {
      case 'absence': {
        const isJustified = change.to === AttendanceStatus.EXCUSED;
        return this.fanout.fanoutAbsence(tenantId, parentUserId, studentName, day, isJustified);
      }
      case 'late':
        return this.fanout.fanoutLateArrival(tenantId, parentUserId, studentName, day);
      case 'correction':
        return this.fanout.fanoutAttendanceCorrection(
          tenantId,
          parentUserId,
          studentName,
          day,
          change,
        );
    }
  }
}
