import type { PrismaService } from '../../common/prisma/prisma.service';
import { type DashboardScope, pupilsIn } from '../dashboard-scope';
import type { DashboardOverviewDto } from '../dto/dashboard.dto';

type PeopleFigures = Pick<DashboardOverviewDto, 'totalStudents' | 'classesCount'>;

export async function peopleFigures(
  prisma: PrismaService,
  scope: DashboardScope,
): Promise<PeopleFigures> {
  const { tenantId, schoolYear, classIds, children } = scope;
  // A parent counts the children they see listed, one who left the school included.
  if (children) {
    const classes = new Set(children.flatMap(({ classId }) => classId ?? []));
    return { totalStudents: children.length, classesCount: classes.size };
  }
  const [totalStudents, classesCount] = await Promise.all([
    prisma.student.count({ where: pupilsIn(scope) }),
    classIds?.length ?? prisma.class.count({ where: { tenantId, schoolYear, deletedAt: null } }),
  ]);
  return { totalStudents, classesCount };
}
