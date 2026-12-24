import { Injectable } from '@nestjs/common';

import { FamilyNoticesService } from '../attendance/classroom/family-notices.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { NotificationType } from '../notifications/dto/notification.dto';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';

export interface SharedReport {
  activityId: string;
  /** Of the activity. */
  name: string;
  title: string;
}

/** Tells the parents that they can read the report of an activity: once each, whatever happens. */
@Injectable()
export class ActivityReportNoticesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly families: FamilyNoticesService,
    private readonly fanout: NotificationFanoutService,
  ) {}

  /** To call once these pupils take part and the report is visible. Returns at once. */
  schedule(tenantId: string, report: SharedReport, studentIds: readonly string[]): void {
    this.families.schedule(tenantId, studentIds, ({ parentUserId }) =>
      this.tellOnce(tenantId, report, parentUserId),
    );
  }

  /** A report hidden then shown again, or a brother who took part too, is not news. */
  private async tellOnce(
    tenantId: string,
    { activityId, name, title }: SharedReport,
    parentUserId: string,
  ): Promise<void> {
    const alreadyTold = await this.prisma.notification.findFirst({
      where: {
        tenantId,
        userId: parentUserId,
        type: NotificationType.ACTIVITY_REPORT,
        data: { path: ['activityId'], equals: activityId },
      },
      select: { id: true },
    });
    if (alreadyTold) return;
    await this.fanout.fanoutActivityReport(tenantId, parentUserId, name, title, activityId);
  }
}
