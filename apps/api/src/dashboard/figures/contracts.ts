import { UserRole } from '@prisma/client';

import type { PrismaService } from '../../common/prisma/prisma.service';
import { dueSoon } from '../../hr/contract-deadlines';
import type { DashboardScope } from '../dashboard-scope';
import type { DashboardOverviewDto } from '../dto/dashboard.dto';

/** The trial periods and the terms that end soon, for the direction; null for everyone else. */
export async function contractFigures(
  prisma: PrismaService,
  { role, tenantId, today }: DashboardScope,
): Promise<Pick<DashboardOverviewDto, 'contractsDue'>> {
  if (role !== UserRole.SCHOOL_ADMIN && role !== UserRole.SUPER_ADMIN)
    return { contractsDue: null };
  const where = { ...dueSoon(today), tenantId };
  return { contractsDue: await prisma.employmentContract.count({ where }) };
}
