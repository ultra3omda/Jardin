import { dayRangeIn } from '@ecole-saas/shared';
import { ReservationStatus, RouteStatus, UserRole } from '@prisma/client';

import { toDateColumn } from '../../attendance/classroom/calendar-day';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { CURRENT_STUDENT } from '../../students/student-roster';
import type { DashboardScope } from '../dashboard-scope';
import type { DashboardOverviewDto } from '../dto/dashboard.dto';

type ServiceFigures = Pick<DashboardOverviewDto, 'canteenToday' | 'busesActive' | 'infirmaryToday'>;

/** Canteen, buses and infirmary: the day of the staff; null for everyone else. */
export async function serviceFigures(
  prisma: PrismaService,
  { role, tenantId, timeZone, today }: DashboardScope,
): Promise<ServiceFigures> {
  if (role !== UserRole.STAFF) {
    return { canteenToday: null, busesActive: null, infirmaryToday: null };
  }
  const { start, end } = dayRangeIn(timeZone, today);
  const [canteenToday, busesActive, infirmaryToday] = await Promise.all([
    prisma.canteenReservation.count({
      where: {
        tenantId,
        date: toDateColumn(today),
        status: { not: ReservationStatus.CANCELLED },
        student: CURRENT_STUDENT,
      },
    }),
    prisma.busRoute.count({ where: { tenantId, status: RouteStatus.ACTIVE, deletedAt: null } }),
    prisma.infirmaryVisit.count({
      where: { tenantId, deletedAt: null, visitedAt: { gte: start, lt: end } },
    }),
  ]);
  return { canteenToday, busesActive, infirmaryToday };
}
