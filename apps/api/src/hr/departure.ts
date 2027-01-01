import { ContractStatus, LeaveStatus, type Prisma } from '@prisma/client';

import { timeZoneOf } from '../attendance/classroom/school-clock';
import { waitForTurn } from '../attendance/classroom/turn';
import { type AuditEvent, describeChanges } from '../common/audit/audit-trail.service';
import { employeeTurn } from './contract-rules';
import { contractTurn, termsOf } from './contract.mapper';
import { endedTerms } from './contract-end';
import { tracedLeave } from './leaves.service';
import { schoolDay } from './school-days';

type Tx = Prisma.TransactionClient;
type Record = (event: AuditEvent) => Promise<void>;

interface Employee {
  id: string;
  tenantId: string;
}

const BECAUSE = 'account_closed';

/**
 * Somebody leaves the school. Their contracts stop today, so that the last month is still paid
 * and none after, and their requests wait for no answer any more. Everything stays readable.
 * To call in the transaction that closes the account.
 */
export async function closeStaffFile(tx: Tx, employee: Employee, record: Record): Promise<void> {
  await endContracts(tx, employee, record);
  await takeBackLeaves(tx, employee, record);
}

async function endContracts(tx: Tx, { id: userId, tenantId }: Employee, record: Record) {
  // Whoever is writing a contract for them finishes first, or will find the account closed.
  await waitForTurn(tx, employeeTurn(tenantId, userId));
  const timeZone = await timeZoneOf(tx, tenantId);
  const today = schoolDay(new Date(), timeZone);
  const running = { tenantId, userId, status: ContractStatus.ACTIVE, deletedAt: null };
  const contracts = await tx.employmentContract.findMany({ where: running, select: { id: true } });
  for (const { id } of contracts) {
    await waitForTurn(tx, contractTurn(id));
    const contract = await tx.employmentContract.findFirst({ where: { ...running, id } });
    if (!contract) continue;

    // One that has not started never will: there is no day to end it on.
    const hasStarted = contract.startDate <= today;
    const terms = hasStarted ? endedTerms(contract, {}, { timeZone }) : { deletedAt: new Date() };
    await tx.employmentContract.update({ where: { id, tenantId }, data: terms });
    await record({
      action: hasStarted ? 'contract.ended' : 'contract.deleted',
      resource: 'contract',
      metadata: {
        contractId: id,
        employeeId: userId,
        ...(hasStarted
          ? describeChanges(contract, terms, { show: ['status', 'endedOn', 'endReason'] })
          : termsOf(contract)),
        because: BECAUSE,
      },
    });
  }
}

async function takeBackLeaves(tx: Tx, { id: userId, tenantId }: Employee, record: Record) {
  const waiting = { tenantId, userId, status: LeaveStatus.PENDING, deletedAt: null };
  for (const leave of await tx.leaveRequest.findMany({ where: waiting })) {
    const { count } = await tx.leaveRequest.updateMany({
      where: { ...waiting, id: leave.id },
      data: { deletedAt: new Date() },
    });
    // Answered in the meantime: it keeps its answer.
    if (count === 0) continue;
    await record({
      action: 'leave.cancelled',
      resource: 'leave',
      metadata: { ...tracedLeave(leave), statusBefore: LeaveStatus.PENDING, because: BECAUSE },
    });
  }
}
