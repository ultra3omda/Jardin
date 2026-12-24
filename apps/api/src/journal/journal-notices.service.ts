import { Injectable } from '@nestjs/common';

import { FamilyNoticesService } from '../attendance/classroom/family-notices.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';

const QUEUE = 'journal';

/** Tells the parents that the journal of their child is there, once a day at most. */
@Injectable()
export class JournalNoticesService {
  constructor(
    private readonly families: FamilyNoticesService,
    private readonly fanout: NotificationFanoutService,
  ) {}

  /** To call once the entries are written. Returns at once. */
  schedule(tenantId: string, day: string, studentIds: readonly string[]): void {
    this.families.schedule(
      tenantId,
      studentIds,
      ({ parentUserId, studentId, studentName }) =>
        this.fanout.fanoutJournal(tenantId, parentUserId, studentName, day, studentId),
      QUEUE,
    );
  }
}
