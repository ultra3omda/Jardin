import { isMonthToCome, monthlyHours, salaryOn } from '@ecole-saas/shared';
import { BadRequestException } from '@nestjs/common';
import { PayBasis, Prisma } from '@prisma/client';

import { timeZoneOf, todayAt } from '../attendance/classroom/school-clock';
import { contractForMonth, daysCovered, partialMonthOf } from './contract-in-force';
import { SALARY_STEPS, toSalaryStep } from './contract.mapper';
import type { HourlyPayDto, PayslipResponseDto, SalaryChangeDto } from './dto/payslip.dto';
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

type ContractWithSteps = Prisma.EmploymentContractGetPayload<{
  include: { salarySteps: typeof SALARY_STEPS };
}>;

export async function contractOf(
  db: Db,
  { tenantId, userId, period }: PayslipKey,
): Promise<{ contract: ContractWithSteps | undefined; timeZone: string }> {
  const timeZone = await timeZoneOf(db, tenantId);
  const contracts = await db.employmentContract.findMany({
    where: { tenantId, userId, deletedAt: null },
    include: { salarySteps: SALARY_STEPS },
  });
  return { contract: contractForMonth(contracts, period, timeZone), timeZone };
}

const HOURS_DECIMALS = 2;
const MILLIMES = 3;

/**
 * What an average month is worth at an hourly rate, for the weekly hours that were signed. The
 * hours really done are not known here: `hourly` says what the amount was worked out from.
 */
function monthAtRate(
  rate: string,
  weeklyHours: number | null,
): { amount: Prisma.Decimal; hourly: HourlyPayDto } {
  if (weeklyHours === null) throw new BadRequestException(REFUSAL.CONTRACT_NEEDS_HOURS);
  const hours = new Prisma.Decimal(monthlyHours(weeklyHours));
  return {
    amount: hours.times(rate).toDecimalPlaces(MILLIMES),
    hourly: { rate, weeklyHours, monthlyHours: hours.toFixed(HOURS_DECIMALS) },
  };
}

/**
 * The salary a month is paid from: the one of the last day the contract covers in it. Like a month
 * that is not covered whole, one where it changed is not shared out yet: `change` says so.
 */
export function salaryOfMonth(
  { baseSalary, salarySteps, ...contract }: ContractWithSteps,
  period: string,
  timeZone: string,
): { baseSalary: Prisma.Decimal; change: SalaryChangeDto | null; hourly: HourlyPayDto | null } {
  const { firstDay, lastDay } = daysCovered(contract, period, timeZone);
  const dated = { baseSalary: baseSalary.toString(), salarySteps: salarySteps.map(toSalaryStep) };
  const [before, after] = [salaryOn(dated, firstDay), salaryOn(dated, lastDay)];
  const isHourly = contract.payBasis === PayBasis.HOURLY;
  const paid = isHourly ? monthAtRate(after.baseSalary, contract.weeklyHours) : null;
  return {
    baseSalary: paid?.amount ?? new Prisma.Decimal(after.baseSalary),
    hourly: paid?.hourly ?? null,
    change:
      after.since && after.since > firstDay && after.baseSalary !== before.baseSalary
        ? { effectiveOn: after.since, before: before.baseSalary }
        : null,
  };
}

/**
 * A payslip for the direction. A draft starts from the salary of a full month: it says so when
 * the contract does not cover the month whole, or when its salary changed meanwhile.
 */
export async function answerOf(db: Db, row: PayslipRow): Promise<PayslipResponseDto> {
  const answer = toPayslipResponse(row, { showsNotes: true });
  const toCheck = answer.status === 'DRAFT' ? await whatToCheck(db, row) : null;
  return { ...answer, partialMonth: null, salaryChange: null, hourlyPay: null, ...toCheck };
}

async function whatToCheck(
  db: Db,
  row: PayslipRow,
): Promise<Pick<PayslipResponseDto, 'partialMonth' | 'salaryChange' | 'hourlyPay'> | null> {
  const { contract, timeZone } = await contractOf(db, row);
  if (!contract) return null;
  const { baseSalary, change, hourly } = salaryOfMonth(contract, row.period, timeZone);
  // A draft made before the contract was corrected starts from another salary.
  const isCurrent = row.baseSalary.equals(baseSalary);
  return {
    partialMonth: partialMonthOf(contract, row.period, timeZone),
    salaryChange: isCurrent ? change : null,
    hourlyPay: isCurrent ? hourly : null,
  };
}
