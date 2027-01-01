/** The contracts, the leave and the payslips of the team. */
import { Prisma, type ContractType, type FixedTermReason, type LeaveType } from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { computePayslipTotals } from '../../../src/hr/payroll.service';
import { instantAt, monthBefore } from '../demo-clock';
import type { DemoSchool } from '../demo-school';
import type { RowOf, SchoolRows } from '../school-rows';
import { legalFileRows, type LegalFilePlan } from './legal-files';

export interface EmployeePlan extends LegalFilePlan {
  type: ContractType;
  /** For a CDD: the case in which the law allows its term. */
  fixedTermReason?: FixedTermReason;
  /** In dinars, for a month. */
  salary: string;
  weeklyHours: number;
  /** School years before this one: at least one, for the payslips of the summer. */
  yearsHere: number;
  /** What their contract started with, raised to `salary` a year later: for two years here or more. */
  startedAt?: string;
}

export interface LeavePlan {
  employee: string;
  type: LeaveType;
  /** School days from today, before it or after: -6 to -5 for two days last week. */
  from: number;
  to: number;
  reason: string;
  answer?: { isApproved: boolean; note?: string };
}

const CURRENCY = 'TND';
const PAID_MONTHS = 2;
const ISSUED_ON = '28';
const ISSUED_AT = '10:00';

const TRAVEL_ALLOWANCE = new Prisma.Decimal('60.000');

export function staffRows(
  school: DemoSchool,
  employees: EmployeePlan[],
  leaves: LeavePlan[],
): SchoolRows {
  const slips = employees.flatMap((employee) =>
    Array.from({ length: PAID_MONTHS }, (_, i) =>
      payslipOf(school, employee, monthBefore(school.clock.today, i + 1)),
    ),
  );
  return {
    ...legalFileRows(school, employees),
    EmploymentContract: employees.map((employee) => contractRow(school, employee)),
    ContractSalaryStep: employees
      .filter(({ startedAt }) => startedAt)
      .map((employee) => raiseRow(school, employee)),
    LeaveRequest: leaves.map((leave) => leaveRow(school, leave)),
    Payslip: slips.map(({ slip }) => slip),
    PayslipComponent: slips.flatMap(({ lines }) => lines),
  };
}

function contractRow(
  school: DemoSchool,
  { key, type, fixedTermReason, salary, startedAt, weeklyHours, yearsHere }: EmployeePlan,
): RowOf<'EmploymentContract'> {
  const [firstYear, lastYear] = school.clock.schoolYear.split('-').map(Number);
  return {
    id: school.rowId('contract', key),
    userId: school.accountId(key),
    type,
    startDate: toDateColumn(`${firstYear - yearsHere}-09-01`),
    fixedTermReason,
    endDate: type === 'CDD' ? toDateColumn(`${lastYear}-08-31`) : null,
    baseSalary: new Prisma.Decimal(startedAt ?? salary),
    currency: CURRENCY,
    weeklyHours,
  };
}

function raiseRow(
  school: DemoSchool,
  { key, salary, yearsHere }: EmployeePlan,
): RowOf<'ContractSalaryStep'> {
  const firstYear = Number(school.clock.schoolYear.split('-')[0]);
  return {
    id: school.rowId('raise', key),
    contractId: school.rowId('contract', key),
    effectiveOn: toDateColumn(`${firstYear - yearsHere + 1}-09-01`),
    baseSalary: new Prisma.Decimal(salary),
  };
}

function payslipOf(
  school: DemoSchool,
  { key, salary }: EmployeePlan,
  period: string,
): { slip: RowOf<'Payslip'>; lines: RowOf<'PayslipComponent'>[] } {
  const id = school.rowId('payslip', key, period);
  const baseSalary = new Prisma.Decimal(salary);
  // Neither contributions nor tax: Klasso does not work them out yet, and a demo invents nothing.
  const lines = [
    { label: 'Prime de transport', kind: 'EARNING' as const, amount: TRAVEL_ALLOWANCE },
  ];
  const issuedAt = instantAt(`${period}-${ISSUED_ON}`, ISSUED_AT);
  return {
    slip: {
      id,
      userId: school.accountId(key),
      period,
      baseSalary,
      ...computePayslipTotals(baseSalary, lines),
      currency: CURRENCY,
      status: 'ISSUED',
      issuedAt,
      createdAt: issuedAt,
    },
    lines: lines.map((line, i) => ({ id: school.rowId('line', id, i), payslipId: id, ...line })),
  };
}

const ASKED_AT = '12:30';
const ANSWERED_AT = '16:45';

function leaveRow(
  school: DemoSchool,
  { employee, type, from, to, reason, answer }: LeavePlan,
): RowOf<'LeaveRequest'> {
  const { nextDays, pastDays } = school.clock;
  const dayOf = (offset: number): string =>
    offset > 0 ? nextDays[offset - 1] : pastDays[-offset - 1];
  // Asked for the day before a leave of last week, or some days ago for one to come.
  const askedOn = from > 0 ? pastDays[3] : pastDays[-from];
  const answeredOn = from > 0 ? pastDays[1] : askedOn;
  return {
    id: school.rowId('leave', employee, from),
    userId: school.accountId(employee),
    type,
    startDate: toDateColumn(dayOf(from)),
    endDate: toDateColumn(dayOf(to)),
    reason,
    createdAt: instantAt(askedOn, ASKED_AT),
    ...(answer
      ? {
          status: answer.isApproved ? 'APPROVED' : 'REJECTED',
          reviewNote: answer.note,
          reviewedById: school.accountId('admin'),
          reviewedAt: instantAt(answeredOn, ANSWERED_AT),
        }
      : {}),
  };
}
