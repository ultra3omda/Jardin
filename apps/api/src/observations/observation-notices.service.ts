import { Injectable } from '@nestjs/common';
import type { Observation } from '@prisma/client';

import { FamilyNoticesService } from '../attendance/classroom/family-notices.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationType } from '../notifications/dto/notification.dto';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';

type Shared = Pick<Observation, 'studentId' | 'title' | 'createdAt'>;

/** Tells the parents that something was written about their children. */
@Injectable()
export class ObservationNoticesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly families: FamilyNoticesService,
    private readonly fanout: NotificationFanoutService,
  ) {}

  /**
   * To call with one observation, or with the same one written about several
   * pupils: a parent hears about it once, whatever the number of their children.
   * Returns at once.
   */
  schedule(tenantId: string, observations: readonly Shared[]): void {
    const about = new Map(observations.map((row) => [row.studentId, row]));
    const told = new Set<string>();
    this.families.schedule(tenantId, [...about.keys()], async ({ parentUserId, studentId }) => {
      const observation = about.get(studentId);
      if (!observation || told.has(parentUserId)) return;
      told.add(parentUserId);
      if (await this.knowsAbout(tenantId, parentUserId, observation)) return;
      await this.fanout.fanoutObservation(tenantId, parentUserId, observation.title, studentId);
    });
  }

  /** An observation hidden then shown again is not news. */
  private async knowsAbout(
    tenantId: string,
    userId: string,
    { studentId, title, createdAt }: Shared,
  ): Promise<boolean> {
    const earlier = await this.prisma.notification.count({
      where: {
        tenantId,
        userId,
        type: NotificationType.OBSERVATION,
        body: title,
        data: { path: ['studentId'], equals: studentId },
        createdAt: { gte: createdAt },
      },
    });
    return earlier > 0;
  }
}
