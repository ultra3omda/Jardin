import { Injectable } from '@nestjs/common';
import { FeeAssignmentStatus, InstallmentStatus, Prisma, StudentStatus } from '@prisma/client';

import { toDateColumn } from '../../attendance/classroom/calendar-day';
import { schoolOf } from '../../attendance/classroom/school-checks';
import { todayAt } from '../../attendance/classroom/school-clock';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import { PrismaService } from '../../common/prisma/prisma.service';
import { compareByName } from '../../students/student-name-search';
import { type ListUnpaidQueryDto, MOST_UNPAID, type UnpaidInstallmentDto } from './dto/unpaid.dto';
import { duesOf, type InstalmentDue, oldestFirst } from './instalment-dues';

const WITH_PUPIL = {
  assignment: {
    select: {
      schoolYear: true,
      feeType: { select: { id: true, name: true } },
      student: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          classId: true,
          status: true,
          deletedAt: true,
          class: { select: { name: true } },
        },
      },
    },
  },
} satisfies Prisma.FeeInstallmentInclude;

type InstalmentOfPupil = Prisma.FeeInstallmentGetPayload<{ include: typeof WITH_PUPIL }>;

/** The oldest day first and, within a day, the pupils as in every other list. */
const byDayThenName = (a: InstalmentOfPupil, b: InstalmentOfPupil): number =>
  a.dueDate.getTime() - b.dueDate.getTime() ||
  compareByName(a.assignment.student, b.assignment.student) ||
  oldestFirst(a, b);

/** G2 — "Impayés": what the families still owe on the fees of their children. */
@Injectable()
export class UnpaidService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The oldest first, then by name, at most {@link MOST_UNPAID}. An instalment is late
   * the day after its date, and leaves the list as soon as its invoice is settled.
   */
  async list(user: AuthenticatedUser, query: ListUnpaidQueryDto): Promise<UnpaidInstallmentDto[]> {
    const tenantId = schoolOf(user);
    const today = toDateColumn(await todayAt(this.prisma, tenantId));
    const instalments = await this.prisma.feeInstallment.findMany({
      where: {
        tenantId,
        status: { not: InstallmentStatus.PAID },
        dueDate: query.when === 'upcoming' ? { gte: today } : { lt: today },
        assignment: {
          status: { not: FeeAssignmentStatus.CANCELLED },
          feeTypeId: query.feeTypeId,
          schoolYear: query.schoolYear,
          studentId: query.studentId,
          student: { classId: query.classId },
        },
      },
      include: WITH_PUPIL,
    });
    const dues = await duesOf(this.prisma, tenantId, instalments);
    return instalments
      .filter(({ id }) => dues.get(id)!.left.gt(0))
      .sort(byDayThenName)
      .slice(0, MOST_UNPAID)
      .map((instalment) => toUnpaidDto(instalment, dues.get(instalment.id)!, today));
  }
}

function toUnpaidDto(
  { id, assignmentId, label, dueDate, amount, assignment }: InstalmentOfPupil,
  { left, invoiceId }: InstalmentDue,
  today: Date,
): UnpaidInstallmentDto {
  const { student, feeType, schoolYear } = assignment;
  return {
    installmentId: id,
    assignmentId,
    studentId: student.id,
    studentName: `${student.firstName} ${student.lastName}`.trim(),
    studentLeft: student.deletedAt !== null || student.status !== StudentStatus.ACTIVE,
    classId: student.classId,
    className: student.class?.name ?? null,
    schoolYear,
    feeTypeId: feeType.id,
    feeName: feeType.name,
    label,
    dueDate,
    amount: left.toNumber(),
    installmentAmount: amount.toNumber(),
    overdue: dueDate < today,
    invoiceId,
  };
}
