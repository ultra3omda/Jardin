import { Injectable } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';

import { schoolOf } from '../attendance/classroom/school-checks';
import { timeZoneOf, todayAt } from '../attendance/classroom/school-clock';
import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { AuditTrailService, describeChanges } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { pageOf } from '../student-health/shared/list-page';
import { assertMayBecome, correctedTerms, signedTerms, withChanges } from './contract-changes';
import { dueSoon } from './contract-deadlines';
import { endedTerms } from './contract-end';
import { assertNoOther, employeeTurn } from './contract-rules';
import type {
  CreateEmploymentContractDto,
  EndContractDto,
  EmploymentContractResponseDto,
  ListContractsQueryDto,
  ListContractsResponseDto,
  UpdateEmploymentContractDto,
} from './dto/employment-contract.dto';
import {
  CONTRACT_PARTS,
  type ContractRow as Row,
  contractTurn,
  findContract,
  termsOf,
  toContractResponse,
  TRACED,
  type Terms,
} from './contract.mapper';
import { assertEmployee, employeeFilter } from './employee';
import { assertHrAdmin, type HrAuthor } from './hr-access';

type Tx = Prisma.TransactionClient;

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
      ...(query.dueSoon && { AND: dueSoon(await todayAt(this.prisma, tenantId)) }),
      tenantId,
      deletedAt: null,
    };
    const [rows, total, timeZone] = await Promise.all([
      this.prisma.employmentContract.findMany({
        where,
        include: CONTRACT_PARTS,
        orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.employmentContract.count({ where }),
      timeZoneOf(this.prisma, tenantId),
    ]);
    return {
      items: rows.map((row) => toContractResponse(row, user, timeZone)),
      total,
      page,
      pageSize,
    };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<EmploymentContractResponseDto> {
    const row = await findContract(this.prisma, id, user);
    return toContractResponse(row, user, await timeZoneOf(this.prisma, row.tenantId));
  }

  async create(
    { userId, ...dto }: CreateEmploymentContractDto,
    author: HrAuthor,
  ): Promise<EmploymentContractResponseDto> {
    const tenantId = schoolOf(author.actor);
    assertHrAdmin(author.actor);
    const timeZone = await timeZoneOf(this.prisma, tenantId);
    const terms = signedTerms(dto, timeZone);

    const row = await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, employeeTurn(tenantId, userId));
      // Read once it is our turn: the account may just have been closed.
      await assertEmployee(tx, tenantId, userId, { deletedAt: null });
      await assertNoOther(tx, { tenantId, userId }, terms, timeZone);
      const created = await tx.employmentContract.create({
        data: { id: createId(), tenantId, userId, ...terms },
        include: CONTRACT_PARTS,
      });
      await this.trace(tx, 'contract.created', created, termsOf(created), author);
      return created;
    });
    return toContractResponse(row, author.actor, timeZone);
  }

  update(
    id: string,
    dto: UpdateEmploymentContractDto,
    author: HrAuthor,
  ): Promise<EmploymentContractResponseDto> {
    return this.change(id, author, 'contract.updated', (contract, timeZone) =>
      correctedTerms(contract, dto, timeZone),
    );
  }

  /** A contract stops on its last day, today unless said: the months after are not paid from it. */
  end(id: string, dto: EndContractDto, author: HrAuthor): Promise<EmploymentContractResponseDto> {
    return this.change(id, author, 'contract.ended', (contract, timeZone) =>
      endedTerms(contract, dto, { timeZone }),
    );
  }

  async remove(id: string, author: HrAuthor): Promise<void> {
    assertHrAdmin(author.actor);
    await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, contractTurn(id));
      const contract = await findContract(tx, id, author.actor);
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
      const { tenantId, userId } = await findContract(tx, id, actor);
      await waitForTurn(tx, employeeTurn(tenantId, userId));
      await waitForTurn(tx, contractTurn(id));
      const before = await findContract(tx, id, actor);
      const data = changeOf(before, timeZone);
      const changes = describeChanges(before, data, { show: TRACED, hide: ['notes'] });
      if (changes.fields.length === 0) return before;

      await assertMayBecome(tx, before, withChanges(before, data), timeZone);
      const after = await tx.employmentContract.update({
        where: { id, tenantId: before.tenantId },
        data,
        include: CONTRACT_PARTS,
      });
      await this.trace(tx, action, after, changes, author);
      return after;
    });
    return toContractResponse(row, actor, timeZone);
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
