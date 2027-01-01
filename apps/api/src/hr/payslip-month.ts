import { isMonthToCome } from '@ecole-saas/shared';
import { BadRequestException } from '@nestjs/common';
import type { EmploymentContract, Prisma } from '@prisma/client';

import { timeZoneOf, todayAt } from '../attendance/classroom/school-clock';
import { contractForMonth, partialMonthOf } from './contract-in-force';
import type { PartialMonthDto, PayslipResponseDto } from './dto/payslip.dto';
import { REFUSAL } from './hr-refusals';
import { toPayslipResponse, type PayslipRow } from './payslip.mapper';

type Db = Pick<Prisma.TransactionClient, 'employmentContract' | 'tenant'>;
/** There is one payslip for each employee and each month of a school. */
export type PayslipKey = Pick<PayslipRow, 'tenantId' | 'userId' | 'period'>;

/** A month is paid once it has begun: nobody knows yet what will be in a later one. */
export async function refuseMonthToCome(
  db: Db,
  { tenantId, period }: Pick<PayslipKey, 'tenantId' | 'period'>,
): Promise<void> {
  if (!isMonthToCome(period, await todayAt(db, tenantId))) return;
  throw new BadRequestException(REFUSAL.PAYSLIP_MONTH_TO_COME);
}

export async function contractOf(
  db: Db,
  { tenantId, userId, period }: PayslipKey,
): Promise<{ contract: EmploymentContract | undefined; timeZone: string }> {
  const timeZone = await timeZoneOf(db, tenantId);
  const contracts = await db.employmentContract.findMany({
    where: { tenantId, userId, deletedAt: null },
  });
  return { contract: contractForMonth(contracts, period, timeZone), timeZone };
}

/**
 * A payslip for the direction. A draft starts from the salary of a full month: it says so when
 * the contract does not cover the month whole.
 */
export async function answerOf(db: Db, row: PayslipRow): Promise<PayslipResponseDto> {
  const answer = toPayslipResponse(row, { showsNotes: true });
  return { ...answer, partialMonth: answer.status === 'DRAFT' ? await missingDays(db, row) : null };
}

async function missingDays(db: Db, row: PayslipRow): Promise<PartialMonthDto | null> {
  const { contract, timeZone } = await contractOf(db, row);
  return contract ? partialMonthOf(contract, row.period, timeZone) : null;
}
