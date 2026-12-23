import { AttendanceStatus, type Prisma } from '@prisma/client';

import { toDateColumn } from '../../attendance/classroom/calendar-day';
import type { PrismaService } from '../../common/prisma/prisma.service';
import { CURRENT_STUDENT } from '../../students/student-roster';
import { type DashboardScope, idsOf } from '../dashboard-scope';
import type { AbsentStudentDto, DashboardOverviewDto } from '../dto/dashboard.dto';

type RegisterFigures = Pick<
  DashboardOverviewDto,
  | 'attendanceTaken'
  | 'classesMarked'
  | 'presentToday'
  | 'attendanceRate'
  | 'todayAttendance'
  | 'absentStudents'
>;

/** The panel names the first ones; the register shows them all. */
const ABSENT_SHOWN = 8;

/** Nobody was marked yet: not a school where nobody came. */
export const NOT_TAKEN: RegisterFigures = {
  attendanceTaken: false,
  classesMarked: 0,
  presentToday: null,
  attendanceRate: null,
  todayAttendance: { present: null, absent: null, late: null, excused: null },
  absentStudents: [],
};

function linesOfToday(scope: DashboardScope): Prisma.AttendanceWhereInput {
  const { tenantId, today, classIds, children } = scope;
  return {
    tenantId,
    date: toDateColumn(today),
    ...(classIds ? { classId: { in: classIds } } : {}),
    // A parent's child who left has no line today; others only count while they are here.
    ...(children ? { studentId: { in: idsOf(children) } } : { student: CURRENT_STUDENT }),
  };
}

async function awayToday(
  prisma: PrismaService,
  lines: Prisma.AttendanceWhereInput,
): Promise<AbsentStudentDto[]> {
  const rows = await prisma.attendance.findMany({
    where: { ...lines, status: { not: AttendanceStatus.PRESENT } },
    // In the order of the enum: the absent ones first.
    orderBy: [
      { status: 'asc' },
      { student: { lastName: 'asc' } },
      { student: { firstName: 'asc' } },
      { id: 'asc' },
    ],
    take: ABSENT_SHOWN,
    select: {
      status: true,
      student: { select: { firstName: true, lastName: true } },
      class: { select: { name: true } },
    },
  });
  return rows.flatMap(({ status, student, class: group }) =>
    status === AttendanceStatus.PRESENT
      ? []
      : [
          {
            name: `${student.firstName} ${student.lastName}`,
            className: group?.name ?? null,
            status,
          },
        ],
  );
}

/** What the register says today, and nothing of the days before. */
export async function registerFigures(
  prisma: PrismaService,
  scope: DashboardScope,
): Promise<RegisterFigures> {
  const lines = linesOfToday(scope);
  const groups = await prisma.attendance.groupBy({
    by: ['classId', 'status'],
    where: lines,
    _count: true,
  });
  if (groups.length === 0) return NOT_TAKEN;

  const countOf = (status: AttendanceStatus): number =>
    groups.filter((group) => group.status === status).reduce((sum, { _count }) => sum + _count, 0);
  const todayAttendance = {
    present: countOf(AttendanceStatus.PRESENT),
    absent: countOf(AttendanceStatus.ABSENT),
    late: countOf(AttendanceStatus.LATE),
    excused: countOf(AttendanceStatus.EXCUSED),
  };
  const { present, absent, late, excused } = todayAttendance;
  const presentToday = present + late;
  return {
    attendanceTaken: true,
    classesMarked: new Set(groups.flatMap(({ classId }) => classId ?? [])).size,
    presentToday,
    attendanceRate: Math.round((presentToday / (presentToday + absent + excused)) * 100),
    todayAttendance,
    absentStudents: await awayToday(prisma, lines),
  };
}
