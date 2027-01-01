import { Injectable } from '@nestjs/common';
import { OPEN_ACCOUNT } from '../common/people/open-account';
import { PrismaService } from '../common/prisma/prisma.service';
import { deriveDemoRequests, isPendingDemo, MAX_DEMO_AUDIT_ROWS } from '../demo-requests/demo-status.util';
import { CURRENT_STUDENT } from '../students/student-roster';
import { DEMO_TENANT_SLUG_PREFIX } from './constants/demo-tenants';
import { AnalyticsDto, CategoryCountDto, GrowthPointDto, OverviewDto } from './dto/platform.dto';
import { recurringRevenue } from './recurring-revenue';

/**
 * Excludes seeded demo tenants (slug `demo-*`) from platform figures. Applied to
 * `tenant.slug` directly, or nested under `tenant` for user/student counts —
 * which also drops internal super-admins (no tenant) from the user count.
 */
const NOT_DEMO_SLUG = { not: { startsWith: DEMO_TENANT_SLUG_PREFIX } };

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function buildGrowth(dates: Date[]): GrowthPointDto[] {
  const byMonth = new Map<string, number>();
  for (const date of dates) {
    const key = monthKey(date);
    byMonth.set(key, (byMonth.get(key) ?? 0) + 1);
  }
  const months = [...byMonth.keys()].sort();
  let cumulative = 0;
  return months.map((month) => {
    const newTenants = byMonth.get(month) ?? 0;
    cumulative += newTenants;
    return { month, newTenants, cumulativeTenants: cumulative };
  });
}

function countBy(values: Array<string | null>): CategoryCountDto[] {
  const counts = new Map<string, number>();
  for (const value of values) {
    const label = value ?? 'inconnu';
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

@Injectable()
export class PlatformAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(): Promise<OverviewDto> {
    const [tenants, users, students, requested, statuses, revenue] = await Promise.all([
      this.prisma.tenant.count({ where: { deletedAt: null, slug: NOT_DEMO_SLUG } }),
      this.prisma.user.count({ where: { ...OPEN_ACCOUNT, tenant: { slug: NOT_DEMO_SLUG } } }),
      this.prisma.student.count({ where: { ...CURRENT_STUDENT, tenant: { slug: NOT_DEMO_SLUG } } }),
      this.prisma.auditLog.findMany({
        where: { action: 'demo.requested' },
        orderBy: { createdAt: 'desc' },
        take: MAX_DEMO_AUDIT_ROWS,
      }),
      this.prisma.auditLog.findMany({
        where: { action: 'demo.status_changed' },
        orderBy: { createdAt: 'desc' },
        take: MAX_DEMO_AUDIT_ROWS,
      }),
      recurringRevenue(this.prisma, { deletedAt: null, slug: NOT_DEMO_SLUG }, new Date()),
    ]);
    const pendingDemoRequests = deriveDemoRequests(requested, statuses).filter((r) =>
      isPendingDemo(r.status),
    ).length;

    return { tenants, users, students, pendingDemoRequests, ...revenue, currency: 'TND' };
  }

  async analytics(): Promise<AnalyticsDto> {
    const [tenants, users] = await Promise.all([
      this.prisma.tenant.findMany({ where: { deletedAt: null, slug: NOT_DEMO_SLUG }, select: { createdAt: true, type: true, locale: true } }),
      this.prisma.user.findMany({ where: { ...OPEN_ACCOUNT, tenant: { slug: NOT_DEMO_SLUG } }, select: { role: true } }),
    ]);
    return {
      tenantGrowth: buildGrowth(tenants.map((t) => t.createdAt)),
      tenantsByType: countBy(tenants.map((t) => t.type)),
      tenantsByLocale: countBy(tenants.map((t) => t.locale)),
      usersByRole: countBy(users.map((u) => u.role)),
    };
  }
}
