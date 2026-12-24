import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { compareByName } from '../students/student-name-search';
import { rosterOf } from '../students/student-roster';
import { toAttendanceDto } from './attendance.mapper';
import { fromDateColumn, toDateColumn } from './classroom/calendar-day';
import { findClassOfSchool, schoolOf } from './classroom/school-checks';
import {
  AttendanceDayQueryDto,
  AttendanceHistoryQueryDto,
  AttendanceSheetDto,
  AttendanceSheetLineDto,
  ListAttendanceResponseDto,
  MyChildrenAttendanceResponseDto,
} from './dto/attendance.dto';

const PUPIL_NAME = { id: true, firstName: true, lastName: true } satisfies Prisma.StudentSelect;

const WITH_CONTEXT = {
  student: { select: PUPIL_NAME },
  class: { select: { id: true, name: true, schoolYear: true, deletedAt: true } },
  recordedBy: { select: { firstName: true, lastName: true } },
} satisfies Prisma.AttendanceInclude;

type Pupil = Prisma.StudentGetPayload<{ select: typeof PUPIL_NAME }>;
type Line = Prisma.AttendanceGetPayload<{ include: typeof WITH_CONTEXT }>;

@Injectable()
export class AttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  /** What is recorded for a class on a day, for the phones that build the sheet themselves. */
  async listByClassAndDate(
    { classId, date }: AttendanceDayQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListAttendanceResponseDto> {
    const rows = await this.prisma.attendance.findMany({
      where: this.linesOf(schoolOf(user), classId, date),
      orderBy: { studentId: 'asc' },
    });
    return { items: rows.map(toAttendanceDto), total: rows.length };
  }

  /** The roll-call sheet of a class: its pupils, and what is already recorded that day. */
  async sheet(
    { classId, date }: AttendanceDayQueryDto,
    user: AuthenticatedUser,
  ): Promise<AttendanceSheetDto> {
    const tenantId = schoolOf(user);
    const { name } = await findClassOfSchool(this.prisma, tenantId, classId);
    const pupils = await this.prisma.student.findMany({
      where: rosterOf(tenantId, classId),
      select: PUPIL_NAME,
    });
    const lines = await this.prisma.attendance.findMany({
      where: this.linesOf(tenantId, classId, date),
      include: WITH_CONTEXT,
    });

    const lineOf = new Map(lines.map((line) => [line.studentId, line]));
    // Those recorded here who have left the class since stay on the sheet of that day.
    const everyone = new Map([...lines.map((l) => l.student), ...pupils].map((p) => [p.id, p]));
    return {
      classId,
      className: name,
      date,
      lastSaved: this.lastChange(lines.filter((line) => line.classId === classId)),
      lines: [...everyone.values()]
        .sort(compareByName)
        .map((pupil) => this.toSheetLine(pupil, lineOf.get(pupil.id), classId)),
    };
  }

  /** The recorded days of the connected parent's children, most recent first. */
  async myChildrenAttendance(
    user: AuthenticatedUser,
    { page, pageSize }: AttendanceHistoryQueryDto,
  ): Promise<MyChildrenAttendanceResponseDto> {
    const tenantId = schoolOf(user);
    const links = await this.prisma.parentStudent.findMany({
      where: { tenantId, parentUserId: user.id },
      select: { student: { select: PUPIL_NAME } },
    });
    if (links.length === 0) return { items: [], total: 0 };
    const nameById = new Map(
      links.map(({ student }) => [student.id, `${student.firstName} ${student.lastName}`.trim()]),
    );
    const where = { tenantId, studentId: { in: [...nameById.keys()] } };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.attendance.findMany({
        where,
        // The id settles the order of brothers and sisters on the same day from one page to the next.
        orderBy: [{ date: 'desc' }, { id: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.attendance.count({ where }),
    ]);
    return {
      items: rows.map(({ id, studentId, date, status, notes }) => ({
        id,
        studentId,
        studentName: nameById.get(studentId) ?? '',
        date: fromDateColumn(date),
        status,
        notes,
      })),
      total,
    };
  }

  /**
   * The lines of a class for a day: those recorded on its sheet, and those its
   * current pupils already have on the sheet of another class.
   */
  private linesOf(tenantId: string, classId: string, day: string): Prisma.AttendanceWhereInput {
    return {
      tenantId,
      date: toDateColumn(day),
      OR: [{ classId }, { student: rosterOf(tenantId, classId) }],
    };
  }

  private lastChange(lines: readonly Line[]): AttendanceSheetDto['lastSaved'] {
    const [last] = [...lines].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
    if (!last) return null;
    const { firstName, lastName } = last.recordedBy;
    return { at: last.updatedAt.toISOString(), by: `${firstName} ${lastName}`.trim() };
  }

  private toSheetLine(
    pupil: Pupil,
    line: Line | undefined,
    classId: string,
  ): AttendanceSheetLineDto {
    // The line of a class that no longer exists can only be corrected here.
    const elsewhere =
      line?.class && line.class.id !== classId && line.class.deletedAt === null ? line.class : null;
    return {
      studentId: pupil.id,
      firstName: pupil.firstName,
      lastName: pupil.lastName,
      status: line?.status ?? null,
      notes: line?.notes ?? null,
      recordedIn: elsewhere && {
        classId: elsewhere.id,
        name: elsewhere.name,
        schoolYear: elsewhere.schoolYear,
      },
    };
  }
}
