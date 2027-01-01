import { ANNUAL_LEAVE_ALLOWANCE_DAYS, isoDateIn } from '@ecole-saas/shared';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { LeaveStatus, LeaveType, Prisma } from '@prisma/client';

import { fromDateColumn } from '../attendance/classroom/calendar-day';
import { schoolOf } from '../attendance/classroom/school-checks';
import { timeZoneOf, todayAt } from '../attendance/classroom/school-clock';
import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { pageOf } from '../student-health/shared/list-page';
import type {
  CreateLeaveRequestDto,
  LeaveBalanceQueryDto,
  LeaveBalanceResponseDto,
  LeaveRequestResponseDto,
  LeaveState,
  ListLeavesQueryDto,
  ListLeavesResponseDto,
  ReviewLeaveRequestDto,
} from './dto/leave-request.dto';
import {
  assertEmployee,
  assertMayTakeLeave,
  EMPLOYEE,
  employeeFields,
  employeeFilter,
} from './employee';
import { assertHrAdmin, type HrAuthor, isHrAdmin } from './hr-access';
import { HrNotices } from './hr-notices.service';
import { REFUSAL } from './hr-refusals';
import { computeBalance, computeLeaveDays } from './leave-days';
import { assertDaysAreFree, assertWithinReach, leaveTurn } from './leave-rules';
import { assertInOrder, schoolDay, schoolDayOf } from './school-days';

type Tx = Prisma.TransactionClient;
type Row = Prisma.LeaveRequestGetPayload<{ include: { employee: typeof EMPLOYEE } }>;

const WITH_EMPLOYEE = { employee: EMPLOYEE } satisfies Prisma.LeaveRequestInclude;
/**
 * Leave: asked for by the employee, answered once by the direction. Accepted, it is never
 * changed, only cancelled: the days are given back and it stays on the list.
 */
@Injectable()
export class LeavesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
    private readonly notices: HrNotices,
  ) {}

  async list(query: ListLeavesQueryDto, user: AuthenticatedUser): Promise<ListLeavesResponseDto> {
    const tenantId = schoolOf(user);
    const { page, pageSize, skip } = pageOf(query);
    const where: Prisma.LeaveRequestWhereInput = {
      ...shownLeaves(query.status),
      ...(await employeeFilter(this.prisma, tenantId, user, query)),
      tenantId,
    };
    // The direction reads first what waits for its answer.
    const waitingFirst = isHrAdmin(user) ? [{ status: 'asc' } as const] : [];
    const [rows, total, timeZone] = await Promise.all([
      this.prisma.leaveRequest.findMany({
        where,
        include: WITH_EMPLOYEE,
        orderBy: [...waitingFirst, { startDate: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.leaveRequest.count({ where }),
      timeZoneOf(this.prisma, tenantId),
    ]);
    const items = rows.map((row) => toResponse(atSchool(row, timeZone)));
    return { items, total, page, pageSize };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<LeaveRequestResponseDto> {
    return toResponse(await this.findOrThrow(this.prisma, id, user));
  }

  async create(
    { type, startDate, endDate, reason, ...dto }: CreateLeaveRequestDto,
    author: HrAuthor,
  ): Promise<LeaveRequestResponseDto> {
    const { actor } = author;
    const tenantId = schoolOf(actor);
    const userId = dto.userId ?? actor.id;
    if (userId !== actor.id) {
      if (!isHrAdmin(actor)) throw new BadRequestException(REFUSAL.LEAVE_FOR_SOMEONE_ELSE);
      await assertEmployee(this.prisma, tenantId, userId, { deletedAt: null });
    }
    const timeZone = await timeZoneOf(this.prisma, tenantId);
    const [start, end] = [schoolDayOf(startDate, timeZone), schoolDayOf(endDate, timeZone)];
    assertInOrder(start, end);
    assertWithinReach(start, end, isoDateIn(timeZone));

    const leave = await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, leaveTurn(tenantId, userId));
      await assertDaysAreFree(tx, { tenantId, userId, startDate: start, endDate: end });
      const row = await tx.leaveRequest.create({
        data: {
          id: createId(),
          tenantId,
          userId,
          type,
          startDate: start,
          endDate: end,
          reason: reason?.trim() || null,
        },
        include: WITH_EMPLOYEE,
      });
      await this.trace(tx, 'leave.requested', row, {}, author);
      return row;
    });
    // One who answers has asked for somebody else: they know.
    if (userId === actor.id) {
      const { employeeName: employee } = employeeFields(leave.employee);
      const notice = { ...factsOf(leave), event: 'requested', employee } as const;
      this.notices.tellDirection(tenantId, actor, notice);
    }
    return toResponse(leave);
  }

  async review(
    id: string,
    { status, reviewNote }: ReviewLeaveRequestDto,
    author: HrAuthor,
  ): Promise<LeaveRequestResponseDto> {
    const { actor } = author;
    assertHrAdmin(actor);
    const isRefusal = status === LeaveStatus.REJECTED;
    const note = reviewNote?.trim() || null;
    if (isRefusal && !note) throw new BadRequestException(REFUSAL.LEAVE_REFUSAL_REASON_REQUIRED);

    const leave = await this.prisma.$transaction(async (tx) => {
      const asked = await this.findOrThrow(tx, id, actor);
      const { userId, tenantId } = asked;
      // An admin can never approve/reject their own leave.
      if (userId === actor.id) throw new ForbiddenException(REFUSAL.CANNOT_REVIEW_OWN_LEAVE);
      await waitForTurn(tx, leaveTurn(tenantId, userId));
      const isWaiting = asked.status === LeaveStatus.PENDING && !asked.deletedAt;
      if (isWaiting && !isRefusal) await assertDaysAreFree(tx, asked, [LeaveStatus.APPROVED]);
      const { count } = await tx.leaveRequest.updateMany({
        where: { id, tenantId, status: LeaveStatus.PENDING, deletedAt: null },
        data: { status, reviewNote: note, reviewedById: actor.id, reviewedAt: new Date() },
      });
      if (count === 0) throw new ConflictException(REFUSAL.LEAVE_ALREADY_REVIEWED);
      const answered = await this.findOrThrow(tx, id, actor);
      await this.trace(tx, isRefusal ? 'leave.refused' : 'leave.approved', answered, {}, author);
      return answered;
    });
    this.notices.tell(leave.tenantId, leave.userId, {
      ...factsOf(leave),
      ...(isRefusal && note ? { event: 'refused', reason: note } : { event: 'approved' }),
    });
    return toResponse(leave);
  }

  /** Employees take back a request nobody has answered; the direction cancels any. */
  async remove(id: string, author: HrAuthor): Promise<void> {
    const { actor } = author;
    const leave = await this.prisma.$transaction(async (tx) => {
      const row = await this.findOrThrow(tx, id, actor);
      const { tenantId, status } = row;
      if (row.deletedAt) throw new ConflictException(REFUSAL.LEAVE_ALREADY_CANCELLED);
      if (!isHrAdmin(actor) && status !== LeaveStatus.PENDING) {
        throw new ForbiddenException(REFUSAL.ONLY_PENDING_CANCELLABLE);
      }
      const { count } = await tx.leaveRequest.updateMany({
        where: { id, tenantId, status, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (count === 0) throw new ConflictException(REFUSAL.LEAVE_ALREADY_REVIEWED);
      await this.trace(tx, 'leave.cancelled', row, { statusBefore: status }, author);
      return row;
    });
    const isNews = leave.userId !== actor.id && leave.status !== LeaveStatus.REJECTED;
    if (isNews) {
      const wasPending = leave.status === LeaveStatus.PENDING;
      this.notices.tell(leave.tenantId, leave.userId, {
        ...factsOf(leave),
        event: wasPending ? 'request-cancelled' : 'cancelled',
      });
    }
    // The direction had been told of the request.
    if (leave.userId === actor.id && leave.status === LeaveStatus.PENDING) {
      const { employeeName: employee } = employeeFields(leave.employee);
      this.notices.tellDirection(leave.tenantId, actor, {
        ...factsOf(leave),
        event: 'withdrawn',
        employee,
      });
    }
  }

  async balance(
    query: LeaveBalanceQueryDto,
    user: AuthenticatedUser,
  ): Promise<LeaveBalanceResponseDto> {
    const tenantId = schoolOf(user);
    const userId = isHrAdmin(user) ? (query.userId ?? user.id) : user.id;
    if (userId !== user.id) await assertMayTakeLeave(this.prisma, tenantId, userId);
    const year = query.year ?? Number((await todayAt(this.prisma, tenantId)).slice(0, 4));
    const approvedPaid = await this.prisma.leaveRequest.findMany({
      where: {
        tenantId,
        userId,
        deletedAt: null,
        status: LeaveStatus.APPROVED,
        type: LeaveType.PAID,
        startDate: { lt: new Date(Date.UTC(year + 1, 0, 1)) },
        endDate: { gte: new Date(Date.UTC(year, 0, 1)) },
      },
      select: { startDate: true, endDate: true },
    });
    const { takenDays, remainingDays } = computeBalance(approvedPaid, year);
    return { userId, year, allowanceDays: ANNUAL_LEAVE_ALLOWANCE_DAYS, takenDays, remainingDays };
  }

  /** Employees only reach their own leave. */
  private async findOrThrow(
    db: Pick<Tx, 'leaveRequest' | 'tenant'>,
    id: string,
    user: AuthenticatedUser,
  ): Promise<Row> {
    const row = await db.leaveRequest.findFirst({
      where: {
        ...shownLeaves(),
        ...(isHrAdmin(user) ? {} : { userId: user.id }),
        id,
        tenantId: schoolOf(user),
      },
      include: WITH_EMPLOYEE,
    });
    if (!row) throw new NotFoundException(REFUSAL.LEAVE_REQUEST_NOT_FOUND);
    return atSchool(row, await timeZoneOf(db, row.tenantId));
  }

  private trace(
    tx: Tx,
    action: string,
    leave: Row,
    details: Prisma.InputJsonObject,
    { actor, meta }: HrAuthor,
  ): Promise<void> {
    const metadata = { ...tracedLeave(leave), ...details };
    return this.audit.record({ action, resource: 'leave', metadata }, actor, meta, tx);
  }
}

/**
 * What the audit trail keeps of a leave. Neither its kind nor what was written about it: both can
 * speak of health.
 */
export const tracedLeave = (leave: Pick<Row, 'id' | 'userId' | 'startDate' | 'endDate'>) => ({
  leaveId: leave.id,
  employeeId: leave.userId,
  startDate: fromDateColumn(leave.startDate),
  endDate: fromDateColumn(leave.endDate),
});

/** With its days as the school counts them: some were written at the midnight of a phone. */
const atSchool = (row: Row, timeZone: string): Row => ({
  ...row,
  startDate: schoolDay(row.startDate, timeZone),
  endDate: schoolDay(row.endDate, timeZone),
});

/** What people are told of a leave, whatever became of it. */
const factsOf = ({ id, startDate, endDate }: Row) =>
  ({ subject: 'leave', firstDay: startDate, lastDay: endDate, leaveId: id }) as const;

/**
 * The leave in a state, or all of them. An accepted leave that was cancelled still shows; a
 * request that was taken back, or deleted once refused, does not.
 */
export function shownLeaves(state?: LeaveState): Prisma.LeaveRequestWhereInput {
  if (state === 'CANCELLED') return { status: LeaveStatus.APPROVED, deletedAt: { not: null } };
  if (state) return { status: state, deletedAt: null };
  return { OR: [{ deletedAt: null }, { status: LeaveStatus.APPROVED }] };
}

function toResponse(row: Row): LeaveRequestResponseDto {
  return {
    id: row.id,
    userId: row.userId,
    ...employeeFields(row.employee),
    type: row.type,
    status: row.deletedAt ? 'CANCELLED' : row.status,
    startDate: row.startDate.toISOString(),
    endDate: row.endDate.toISOString(),
    days: computeLeaveDays(row.startDate, row.endDate),
    reason: row.reason,
    reviewNote: row.reviewNote,
    reviewedById: row.reviewedById,
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
