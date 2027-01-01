import { salaryOn } from '@ecole-saas/shared';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { Prisma } from '@prisma/client';

import { fromDateColumn, toDateColumn } from '../attendance/classroom/calendar-day';
import { schoolOf } from '../attendance/classroom/school-checks';
import { timeZoneOf } from '../attendance/classroom/school-clock';
import { waitForTurn } from '../attendance/classroom/turn';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { lastDayOf } from './contract-in-force';
import {
  type ContractRow,
  contractTurn,
  findContract,
  toContractResponse,
  toSalaryStep,
} from './contract.mapper';
import type { ChangeSalaryDto, EmploymentContractResponseDto } from './dto/employment-contract.dto';
import { assertHrAdmin, type HrAuthor } from './hr-access';
import { REFUSAL } from './hr-refusals';
import { schoolDay } from './school-days';

type Tx = Prisma.TransactionClient;

/**
 * The salary of a contract changes from a day on: what was paid before keeps the salary it was
 * paid from. Payslips already made, drafts included, do not change.
 */
@Injectable()
export class SalaryStepsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async change(
    contractId: string,
    { effectiveOn, baseSalary }: ChangeSalaryDto,
    author: HrAuthor,
  ): Promise<EmploymentContractResponseDto> {
    assertHrAdmin(author.actor);
    const timeZone = await timeZoneOf(this.prisma, schoolOf(author.actor));
    const row = await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, contractTurn(contractId));
      const contract = await findContract(tx, contractId, author.actor);
      assertWithin(contract, effectiveOn, timeZone);

      const to = new Prisma.Decimal(baseSalary);
      const held = contract.salarySteps.find(
        (step) => toSalaryStep(step).effectiveOn === effectiveOn,
      );
      if (held?.baseSalary.equals(to)) return contract;
      const from = held ? held.baseSalary.toString() : salaryOf(contract, effectiveOn);
      if (held) {
        const where = { id: held.id, tenantId: contract.tenantId };
        await tx.contractSalaryStep.update({ where, data: { baseSalary: to } });
      } else {
        await tx.contractSalaryStep.create({
          data: {
            id: createId(),
            tenantId: contract.tenantId,
            contractId,
            effectiveOn: toDateColumn(effectiveOn),
            baseSalary: to,
          },
        });
      }
      const values = { baseSalary: { from, to: to.toString() } };
      const details = { effectiveOn, fields: ['baseSalary'], values };
      await this.trace(tx, 'contract.salary_changed', contract, details, author);
      return findContract(tx, contractId, author.actor);
    });
    return toContractResponse(row, author.actor, timeZone);
  }

  async remove(contractId: string, stepId: string, author: HrAuthor): Promise<void> {
    assertHrAdmin(author.actor);
    await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, contractTurn(contractId));
      const contract = await findContract(tx, contractId, author.actor);
      const step = contract.salarySteps.find(({ id }) => id === stepId);
      if (!step) throw new NotFoundException(REFUSAL.SALARY_CHANGE_NOT_FOUND);
      await tx.contractSalaryStep.delete({ where: { id: stepId, tenantId: contract.tenantId } });
      const { effectiveOn, baseSalary } = toSalaryStep(step);
      const details = { effectiveOn, baseSalary };
      await this.trace(tx, 'contract.salary_change_removed', contract, details, author);
    });
  }

  private trace(
    tx: Tx,
    action: string,
    { id: contractId, userId: employeeId }: ContractRow,
    details: Prisma.InputJsonObject,
    { actor, meta }: HrAuthor,
  ): Promise<void> {
    const metadata = { contractId, employeeId, ...details };
    return this.audit.record({ action, resource: 'contract', metadata }, actor, meta, tx);
  }
}

const salaryOf = ({ baseSalary, salarySteps }: ContractRow, day: string): string =>
  salaryOn({ baseSalary: baseSalary.toString(), salarySteps: salarySteps.map(toSalaryStep) }, day)
    .baseSalary;

/** The salary of the first day is that of the contract itself, and is corrected there. */
function assertWithin(contract: ContractRow, day: string, timeZone: string): void {
  const first = fromDateColumn(schoolDay(contract.startDate, timeZone));
  const last = lastDayOf(contract, timeZone);
  if (day <= first || (last && day > last)) {
    throw new BadRequestException(REFUSAL.SALARY_DAY_OUTSIDE_CONTRACT);
  }
}
