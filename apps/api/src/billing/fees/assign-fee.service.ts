import { ConflictException, Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { FeeAssignmentStatus, type FeeType, Prisma } from '@prisma/client';

import { toDateColumn } from '../../attendance/classroom/calendar-day';
import { schoolOf } from '../../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../../auth/utils/request-meta.utils';
import { AuditTrailService } from '../../common/audit/audit-trail.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { findTarget, type TargetPupil } from './assignment-target';
import type {
  AssignedFeeDto,
  AssignFeeDto,
  FeeAssignmentPreviewDto,
  FeeScheduleDto,
} from './dto/assign-fee.dto';
import { deriveAssignmentStatus } from './fee-installment.util';
import { feeTypeOrThrow, holdFeeType } from './fee-type-lookup';
import { LONG_WRITE } from './long-write';
import { planSchedule } from './plan-schedule';

/** What a request comes to, once the class, the pupils and the amounts were read. */
interface Plan {
  schedule: FeeScheduleDto;
  /** Who owes the fee from now on. */
  billed: TargetPupil[];
  alreadyAssigned: TargetPupil[];
  /** Left out: the fee was taken back from them, and nobody asked to give it again. */
  cancelledBefore: TargetPupil[];
  /** The whole class or level, whoever the fee is for. */
  everybody: { count: number; hadIt: number };
}

/** G2 — Gives a fee to the pupils of a class or of a level. */
@Injectable()
export class AssignFeeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  /** Who would owe what, for the direction to read before it confirms. */
  async preview(user: AuthenticatedUser, dto: AssignFeeDto): Promise<FeeAssignmentPreviewDto> {
    const tenantId = schoolOf(user);
    const fee = await feeTypeOrThrow(this.prisma, tenantId, dto.feeTypeId);
    const plan = await planOf(this.prisma, fee, dto);
    return {
      students: plan.billed.map(toPupilDto),
      alreadyAssigned: plan.alreadyAssigned.length,
      cancelledBefore: plan.cancelledBefore.map(toPupilDto),
      perStudent: plan.schedule,
    };
  }

  /**
   * All the pupils or none. Whoever has the fee already keeps what they owe, so that
   * the same request can be sent again when newcomers join.
   */
  async assign(
    user: AuthenticatedUser,
    dto: AssignFeeDto,
    meta: RequestMeta,
  ): Promise<AssignedFeeDto> {
    const tenantId = schoolOf(user);
    return this.prisma.$transaction(async (tx) => {
      const fee = await holdFeeType(tx, tenantId, dto.feeTypeId);
      const plan = await planOf(tx, fee, dto, { hold: true });
      const { billed, alreadyAssigned, cancelledBefore, schedule } = plan;
      const assignmentIds = await writeAssignments(tx, fee, schedule, billed);
      if (billed.length > 0) {
        await this.audit.record(
          {
            action: 'fee.assigned',
            resource: 'fee_assignment',
            metadata: { ...factsOf(fee, dto, plan), assignmentIds },
          },
          user,
          meta,
          tx,
        );
      }
      return {
        created: billed.length,
        skipped: alreadyAssigned.length,
        cancelled: cancelledBefore.length,
        total: billed.length + alreadyAssigned.length + cancelledBefore.length,
        amountPerStudent: schedule.total,
      };
    }, LONG_WRITE);
  }
}

async function planOf(
  db: Prisma.TransactionClient,
  fee: FeeType,
  dto: AssignFeeDto,
  { hold = false } = {},
): Promise<Plan> {
  if (!fee.active) {
    throw new ConflictException({
      code: 'FEE_TYPE_INACTIVE',
      message: "Ce frais est désactivé. Réactivez-le pour l'affecter.",
    });
  }
  const { everybody, asked } = await findTarget(db, fee, dto, { hold });
  const schedule = await planSchedule(db, fee, dto);
  const assigned = await db.feeAssignment.findMany({
    where: { tenantId: fee.tenantId, feeTypeId: fee.id, schoolYear: fee.schoolYear },
    select: { studentId: true, status: true },
  });
  const statusOf = new Map(assigned.map(({ studentId, status }) => [studentId, status]));
  const wasCancelled = ({ id }: TargetPupil) => statusOf.get(id) === FeeAssignmentStatus.CANCELLED;
  const hasIt = (pupil: TargetPupil) => statusOf.has(pupil.id) && !wasCancelled(pupil);
  const isNew = (pupil: TargetPupil) =>
    !statusOf.has(pupil.id) || (dto.reassignCancelled === true && wasCancelled(pupil));

  return {
    schedule,
    billed: asked.filter(isNew),
    alreadyAssigned: asked.filter(hasIt),
    cancelledBefore: asked.filter((pupil) => wasCancelled(pupil) && !isNew(pupil)),
    everybody: { count: everybody.length, hadIt: everybody.filter(hasIt).length },
  };
}

/** One assignment and its instalments per pupil. An assignment that was cancelled starts again. */
async function writeAssignments(
  tx: Prisma.TransactionClient,
  { tenantId, id: feeTypeId, schoolYear }: FeeType,
  { total, installments }: FeeScheduleDto,
  pupils: readonly TargetPupil[],
): Promise<string[]> {
  if (pupils.length === 0) return [];
  const studentIds = pupils.map(({ id }) => id);
  const { CANCELLED } = FeeAssignmentStatus;
  await tx.feeAssignment.deleteMany({
    where: { tenantId, feeTypeId, schoolYear, status: CANCELLED, studentId: { in: studentIds } },
  });

  const assignments = studentIds.map((studentId) => ({ id: createId(), studentId }));
  await tx.feeAssignment.createMany({
    data: assignments.map((assignment) => ({
      ...assignment,
      tenantId,
      feeTypeId,
      schoolYear,
      totalAmount: total,
      status: deriveAssignmentStatus(total, 0),
    })),
  });
  await tx.feeInstallment.createMany({
    data: assignments.flatMap(({ id: assignmentId }) =>
      installments.map(({ label, dueDate, amount }) => ({
        id: createId(),
        tenantId,
        assignmentId,
        label,
        dueDate: toDateColumn(dueDate),
        amount,
      })),
    ),
  });
  return assignments.map(({ id }) => id);
}

/**
 * What the journal keeps of an assignment. Those who received the fee are named as soon as
 * somebody of the class did not: "CP-A" alone would say that the whole class owes it.
 */
function factsOf(
  { id: feeTypeId, name, schoolYear }: FeeType,
  { classId, level, advanceAmount }: AssignFeeDto,
  { schedule: { total, installments }, billed, everybody }: Plan,
): Prisma.InputJsonObject {
  return {
    feeTypeId,
    name,
    schoolYear,
    ...(classId ? { classId } : { level: level ?? null }),
    amountPerStudent: total,
    advanceAmount: advanceAmount ?? 0,
    installments: installments.map(({ dueDate, amount }) => ({ dueDate, amount })),
    created: billed.length,
    skipped: everybody.hadIt,
    ...(billed.length < everybody.count && { studentIds: billed.map(({ id }) => id) }),
  };
}

const toPupilDto = ({ id, firstName, lastName, className }: TargetPupil) => ({
  id,
  name: `${firstName} ${lastName}`.trim(),
  className,
});
