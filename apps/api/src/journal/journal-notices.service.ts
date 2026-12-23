import { Injectable } from '@nestjs/common';

import { writtenDay } from '../attendance/classroom/calendar-day';
import { FamilyNoticesService, type Family } from '../attendance/classroom/family-notices.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationType } from '../notifications/dto/notification.dto';
import { NotificationsService } from '../notifications/notifications.service';

const KIND = 'journal';

/** Tells the parents that the journal of their child is there, once a day at most. */
@Injectable()
export class JournalNoticesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly families: FamilyNoticesService,
    private readonly notifications: NotificationsService,
  ) {}

  /** To call once the entries are written. Returns at once. */
  schedule(tenantId: string, day: string, studentIds: readonly string[]): void {
    // One call after the other: two people who write at the same moment must not tell twice.
    this.families.schedule(
      tenantId,
      studentIds,
      (family) => this.tell(tenantId, day, family),
      KIND,
    );
  }

  /** In the application only: the fan-out service has no e-mail or push for the journal yet. */
  private async tell(
    tenantId: string,
    day: string,
    { parentUserId, studentId, studentName }: Family,
  ): Promise<void> {
    const alreadyTold = await this.prisma.notification.findFirst({
      where: {
        tenantId,
        userId: parentUserId,
        type: NotificationType.SYSTEM,
        AND: [
          { data: { path: ['kind'], equals: KIND } },
          { data: { path: ['studentId'], equals: studentId } },
          { data: { path: ['date'], equals: day } },
        ],
      },
      select: { id: true },
    });
    if (alreadyTold) return;

    await this.notifications.create(tenantId, {
      userId: parentUserId,
      type: NotificationType.SYSTEM,
      title: `Journal du jour : ${studentName}`,
      body: `Le journal du ${writtenDay(day)} est disponible.`,
      data: { kind: KIND, studentId, date: day, href: '/journal' },
    });
  }
}
