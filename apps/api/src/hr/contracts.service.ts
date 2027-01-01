import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { ContractStatus, Prisma } from '@prisma/client';

import { schoolOf } from '../attendance/classroom/school-checks';
import { timeZoneOf } from '../attendance/classroom/school-clock';
import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { pageOf } from '../student-health/shared/list-page';
import { lastDayOf } from './contract-in-force';
import { assertHasItsTerm, assertNoOther, employeeTurn } from './contract-rules';
import type {
  CreateEmploymentContractDto,
  EmploymentContractResponseDto,
  ListContractsQueryDto,
  ListContractsResponseDto,
  UpdateEmploymentContractDto,
} from './dto/employment-contract.dto';
import { assertEmployee, EMPLOYEE, employeeFields, employeeFilter } from './employee';
import { assertHrAdmin, type HrAuthor, isHrAdmin } from './hr-access';
import { REFUSAL } from './hr-refusals';
import { assertInOrder, schoolDay, schoolDayOf } from './school-days';

type Tx = Prisma.TransactionClient;
type Row = Prisma.EmploymentContractGetPayload<{ include: { employee: typeof EMPLOYEE } }>;
type Terms = Pick<Row, (typeof TRACED)[number] | 'notes'>;

const WITH_EMPLOYEE = { employee: EMPLOYEE } satisfies Prisma.EmploymentContractInclude;

/** Kept in the trace of a change with both values; the notes are only named. */
const TRACED = ['type', 'status', 'startDate', 'endDate', 'baseSalary', 'weeklyHours'] as const;

/** Those who change the same contract wait for each other. */
export const contractTurn = (id: string): string => `contract:${id}`;

/** Contracts: kept by the direction, read by their employee, every change of salary recorded. */
@Injectable()
export class ContractsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async list(
    query: ListContractsQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListContractsResponseDto> {
    const tenantId = schoolOf(user);
    const { page, pageSize, skip } = pageOf(query);
    const where: Prisma.EmploymentContractWhereInput = {
      ...(await employeeFilter(this.prisma, tenantId, user, query)),
      ...(query.status ? { status: query.status } : {}),
      tenantId,
      deletedAt: null,
    };
    const [rows, total, timeZone] = await Promise.all([
      this.prisma.employmentContract.findMany({
        where,
        include: WITH_EMPLOYEE,
        orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.employmentContract.count({ where }),
      timeZoneOf(this.prisma, tenantId),
    ]);
    return { items: rows.map((row) => toResponse(row, user, timeZone)), total, page, pageSize };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<EmploymentContractResponseDto> {
    const row = await this.findOrThrow(this.prisma, id, user);
    return toResponse(row, user, await timeZoneOf(this.prisma, row.tenantId));
  }

  async create(
    { userId, startDate, endDate, baseSalary, ...rest }: CreateEmploymentContractDto,
    author: HrAuthor,
  ): Promise<EmploymentContractResponseDto> {
    const tenantId = schoolOf(author.actor);
    assertHrAdmin(author.actor);
    const timeZone = await timeZoneOf(this.prisma, tenantId);
    const start = schoolDayOf(startDate, timeZone);
    const end = endDate ? schoolDayOf(endDate, timeZone) : null;
    assertInOrder(start, end);

    const row = await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, employeeTurn(tenantId, userId));
      // Read once it is our turn: the account may just have been closed.
      await assertEmployee(tx, tenantId, userId, { deletedAt: null });
      assertHasItsTerm({ type: rest.type, endDate: end });
      await assertNoOther(tx, { tenantId, userId }, { startDate: start, endDate: end }, timeZone);
      const created = await tx.employmentContract.create({
        data: {
          id: createId(),
          tenantId,
          userId,
          type: rest.type,
          startDate: start,
          endDate: end,
          baseSalary: new Prisma.Decimal(baseSalary),
          weeklyHours: rest.weeklyHours ?? null,
          notes: rest.notes ?? null,
        },
        include: WITH_EMPLOYEE,
      });
      await this.trace(tx, 'contract.created', created, termsOf(created), author);
      return created;
    });
    return toResponse(row, author.actor, timeZone);
  }

  update(
    id: string,
    { startDate, endDate, baseSalary, ...rest }: UpdateEmploymentContractDto,
    author: HrAuthor,
  ): Promise<EmploymentContractResponseDto> {
    return this.change(id, author, 'contract.updated', (contract, timeZone) => ({
      ...rest,
      // A field left out is there all the same, without a value.
      type: rest.type ?? contract.type,
      ...(startDate !== undefined && { startDate: schoolDayOf(startDate, timeZone) }),
      ...(endDate !== undefined && movedEnd(contract, endDate, timeZone)),
      ...(baseSalary !== undefined && { baseSalary: new Prisma.Decimal(baseSalary) }),
    }));
  }

  /** Ended before its term, a contract stops today: the months after are not paid from it. */
  end(id: string, author: HrAuthor): Promise<EmploymentContractResponseDto> {
    return this.change(id, author, 'contract.ended', (contract, timeZone) =>
      endedTerms(contract, schoolDay(new Date(), timeZone)),
    );
  }

  async remove(id: string, author: HrAuthor): Promise<void> {
    assertHrAdmin(author.actor);
    await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, contractTurn(id));
      const contract = await this.findOrThrow(tx, id, author.actor);
      await tx.employmentContract.update({
        where: { id, tenantId: contract.tenantId },
        data: { deletedAt: new Date() },
      });
      await this.trace(tx, 'contract.deleted', contract, termsOf(contract), author);
    });
  }

  /** Writes what really changes in a contract, with the trace of it. */
  private async change(
    id: string,
    author: HrAuthor,
    action: string,
    changeOf: (contract: Row, timeZone: string) => Partial<Terms>,
  ): Promise<EmploymentContractResponseDto> {
    const { actor } = author;
    assertHrAdmin(actor);
    const timeZone = await timeZoneOf(this.prisma, schoolOf(actor));
    const row = await this.prisma.$transaction(async (tx) => {
      const { tenantId, userId } = await this.findOrThrow(tx, id, actor);
      await waitForTurn(tx, employeeTurn(tenantId, userId));
      await waitForTurn(tx, contractTurn(id));
      const before = await this.findOrThrow(tx, id, actor);
      const data = changeOf(before, timeZone);
      const changes = describeChanges(before, data, { show: TRACED, hide: ['notes'] });
      if (changes.fields.length === 0) return before;

      await assertMayBecome(tx, before, { ...before, ...data }, timeZone);
      const after = await tx.employmentContract.update({
        where: { id, tenantId: before.tenantId },
        data,
        include: WITH_EMPLOYEE,
      });
      await this.trace(tx, action, after, changes, author);
      return after;
    });
    return toResponse(row, actor, timeZone);
  }

  /** Employees only reach their own contracts. */
  private async findOrThrow(
    db: Pick<Tx, 'employmentContract'>,
    id: string,
    user: AuthenticatedUser,
  ): Promise<Row> {
    const row = await db.employmentContract.findFirst({
      where: {
        id,
        tenantId: schoolOf(user),
        deletedAt: null,
        ...(isHrAdmin(user) ? {} : { userId: user.id }),
      },
      include: WITH_EMPLOYEE,
    });
    if (!row) throw new NotFoundException(REFUSAL.CONTRACT_NOT_FOUND);
    return row;
  }

  private trace(
    tx: Tx,
    action: string,
    { id: contractId, userId: employeeId }: Row,
    details: Prisma.InputJsonObject,
    { actor, meta }: HrAuthor,
  ): Promise<void> {
    const metadata = { contractId, employeeId, ...details };
    return this.audit.record({ action, resource: 'contract', metadata }, actor, meta, tx);
  }
}

/**
 * Only what changes is held to the rules: a contract written before them keeps the rest of its
 * terms open to correction, and one that stops earlier takes no day from another.
 */
async function assertMayBecome(tx: Tx, before: Row, after: Row, timeZone: string): Promise<void> {
  const hasMoved = (day: 'startDate' | 'endDate'): boolean =>
    before[day]?.getTime() !== after[day]?.getTime();
  assertInOrder(after.startDate, after.endDate);
  if (hasMoved('endDate') || before.type !== after.type) assertHasItsTerm(after);
  if (!hasMoved('startDate') && !hasMoved('endDate')) return;

  const [endedOn, endsOn] = [lastDayOf(before, timeZone), lastDayOf(after, timeZone)];
  const stopsEarlier = endsOn !== undefined && (!endedOn || endsOn <= endedOn);
  if (stopsEarlier && !hasMoved('startDate')) return;
  await assertNoOther(tx, before, after, timeZone);
}

/** What ending a contract changes in it; nothing when it is ended already. */
export function endedTerms(
  { status, startDate, endDate }: Pick<Row, 'status' | 'startDate' | 'endDate'>,
  today: Date,
): Partial<Pick<Row, 'status' | 'endDate'>> {
  if (status === ContractStatus.ENDED) return {};
  if (startDate > today) throw new BadRequestException(REFUSAL.CONTRACT_NOT_STARTED);
  return { status: ContractStatus.ENDED, endDate: endDate && endDate < today ? endDate : today };
}

/**
 * What another end changes in a contract. One that is over runs again until a day to come, or
 * without an end: it was ended by mistake, or a notice period is paid.
 */
export function movedEnd(
  { status, endDate }: Pick<Row, 'status' | 'endDate'>,
  sent: string | null,
  timeZone: string,
  now: Date = new Date(),
): Partial<Pick<Row, 'status' | 'endDate'>> {
  const end = sent ? schoolDayOf(sent, timeZone) : null;
  const written = endDate && schoolDay(endDate, timeZone);
  const isMoved = end?.getTime() !== written?.getTime();
  const isToCome = !end || end > schoolDay(now, timeZone);
  const runsAgain = status === ContractStatus.ENDED && isMoved && isToCome;
  return { endDate: end, ...(runsAgain && { status: ContractStatus.ACTIVE }) };
}

/** A whole contract, for the trace of its first or its last day. */
export const termsOf = (row: Omit<Terms, 'notes'>) => ({
  type: row.type,
  status: row.status,
  startDate: row.startDate.toISOString(),
  endDate: row.endDate?.toISOString() ?? null,
  baseSalary: row.baseSalary.toString(),
  weeklyHours: row.weeklyHours,
});

function toResponse(
  row: Row,
  user: AuthenticatedUser,
  timeZone: string,
): EmploymentContractResponseDto {
  const day = (date: Date): string => schoolDay(date, timeZone).toISOString();
  return {
    id: row.id,
    userId: row.userId,
    ...employeeFields(row.employee),
    type: row.type,
    status: row.status,
    startDate: day(row.startDate),
    endDate: row.endDate && day(row.endDate),
    baseSalary: row.baseSalary.toString(),
    currency: row.currency,
    weeklyHours: row.weeklyHours,
    notes: isHrAdmin(user) ? row.notes : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
