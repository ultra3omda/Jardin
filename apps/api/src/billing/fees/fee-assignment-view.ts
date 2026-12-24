import { FeeAssignmentStatus, Prisma, StudentStatus } from '@prisma/client';

import { fromDateColumn } from '../../attendance/classroom/calendar-day';
import type { FeeAssignmentDto } from './dto/fee-assignments.dto';
import { type InstalmentDue, oldestFirst } from './instalment-dues';

export const ASSIGNMENT_DETAIL = {
  feeType: { select: { name: true } },
  student: {
    select: {
      firstName: true,
      lastName: true,
      classId: true,
      status: true,
      deletedAt: true,
      class: { select: { name: true } },
    },
  },
  installments: true,
} satisfies Prisma.FeeAssignmentInclude;

export type AssignmentWithDetail = Prisma.FeeAssignmentGetPayload<{
  include: typeof ASSIGNMENT_DETAIL;
}>;

const NOTHING = new Prisma.Decimal(0);

function statusOf(
  { status, totalAmount }: AssignmentWithDetail,
  paid: Prisma.Decimal,
  balance: Prisma.Decimal,
): FeeAssignmentStatus {
  if (status === FeeAssignmentStatus.CANCELLED) return status;
  if (balance.isZero() || totalAmount.isZero()) return FeeAssignmentStatus.PAID;
  return paid.isZero() ? FeeAssignmentStatus.DUE : FeeAssignmentStatus.PARTIAL;
}

/** What a pupil owes for a fee, as the direction reads it. */
export function toFeeAssignmentDto(
  assignment: AssignmentWithDetail,
  dues: ReadonlyMap<string, InstalmentDue>,
): FeeAssignmentDto {
  const { id, studentId, student, feeTypeId, feeType, schoolYear, totalAmount } = assignment;
  const instalments = [...assignment.installments]
    .sort(oldestFirst)
    .map((each) => ({ ...each, ...dues.get(each.id)! }));
  const balance = instalments.reduce((sum, { left }) => sum.add(left), NOTHING);
  const paid = instalments.reduce((sum, { amount, left }) => sum.add(amount).sub(left), NOTHING);
  return {
    id,
    studentId,
    studentName: `${student.firstName} ${student.lastName}`.trim(),
    studentLeft: student.deletedAt !== null || student.status !== StudentStatus.ACTIVE,
    classId: student.classId,
    className: student.class?.name ?? null,
    feeTypeId,
    feeName: feeType.name,
    schoolYear,
    status: statusOf(assignment, paid, balance),
    totalAmount: totalAmount.toNumber(),
    paidAmount: paid.toNumber(),
    balance: balance.toNumber(),
    untrackedAdvance: assignment.advanceAmount.toNumber(),
    installments: instalments.map(
      ({ id: instalmentId, label, dueDate, amount, left, invoiceId }) => ({
        id: instalmentId,
        label,
        dueDate: fromDateColumn(dueDate),
        amount: amount.toNumber(),
        left: left.toNumber(),
        invoiceId,
      }),
    ),
  };
}
