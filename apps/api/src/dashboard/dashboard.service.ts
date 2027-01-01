import { Injectable } from '@nestjs/common';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { openScope } from './dashboard-scope';
import type { DashboardOverviewDto } from './dto/dashboard.dto';
import { latestAnnouncements } from './figures/announcements';
import { contractFigures } from './figures/contracts';
import { gradeFigures } from './figures/grades';
import { invoiceFigures } from './figures/invoices';
import { nurseryFigures } from './figures/nursery';
import { peopleFigures } from './figures/people';
import { NOT_TAKEN, registerFigures } from './figures/register';
import { serviceFigures } from './figures/services';
import { teachingFigures } from './figures/teaching';

/** An account of the platform belongs to no school: there is nothing to count. */
const NO_SCHOOL: DashboardOverviewDto = {
  today: null,
  totalStudents: 0,
  classesCount: 0,
  ...NOT_TAKEN,
  averageGrade: null,
  averageTerm: null,
  newGrades: null,
  recentGrades: [],
  pendingPayments: null,
  amountDue: null,
  overduePayments: null,
  overdueAmount: null,
  journalToday: null,
  photosToday: null,
  activitiesToday: null,
  evalsToGrade: null,
  todayLessons: null,
  canteenToday: null,
  busesActive: null,
  infirmaryToday: null,
  contractsDue: null,
  announcements: [],
};

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The figures of the first screen of a role. The database counts: nothing is
   * read row by row, whatever the size of the school. A figure the role cannot
   * open is null, and so is a figure of the day that nobody recorded.
   */
  async overview(user: AuthenticatedUser): Promise<DashboardOverviewDto> {
    if (!user.tenantId) return NO_SCHOOL;
    const scope = await openScope(this.prisma, user, user.tenantId);
    const [
      people,
      register,
      grades,
      invoices,
      nursery,
      teaching,
      services,
      contracts,
      announcements,
    ] = await Promise.all([
      peopleFigures(this.prisma, scope),
      registerFigures(this.prisma, scope),
      gradeFigures(this.prisma, scope),
      invoiceFigures(this.prisma, scope),
      nurseryFigures(this.prisma, scope),
      teachingFigures(this.prisma, scope),
      serviceFigures(this.prisma, scope),
      contractFigures(this.prisma, scope),
      latestAnnouncements(this.prisma, scope),
    ]);
    return {
      today: scope.today,
      ...people,
      ...register,
      ...grades,
      ...invoices,
      ...nursery,
      ...teaching,
      ...services,
      ...contracts,
      announcements,
    };
  }
}
