/** The contracts, the leave and the payslips of the team. */
import { Prisma, type ContractType, type LeaveType } from '@prisma/client';

import { toDateColumn } from '../../../src/attendance/classroom/calendar-day';
import { computePayslipTotals } from '../../../src/hr/payroll.service';
import { instantAt, monthBefore } from '../demo-clock';
import type { DemoSchool } from '../demo-school';
import type { RowOf, SchoolRows } from '../school-rows';

export interface EmployeePlan {
  /** Account of the employee. */
  key: string;
  type: ContractType;
  /** In dinars, for a month. */
  salary: string;
  weeklyHours: number;
  /** School years before this one: at least one, for the payslips of the summer. */
  yearsHere: number;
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
/** What the employee gives to social security, then to income tax, on the gross salary. */
const SOCIAL_SECURITY_RATE = 0.0918;
const INCOME_TAX_RATE = 0.06;
const MILLIMES = 3;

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
    EmploymentContract: employees.map((employee) => contractRow(school, employee)),
    LeaveRequest: leaves.map((leave) => leaveRow(school, leave)),
    Payslip: slips.map(({ slip }) => slip),
    PayslipComponent: slips.flatMap(({ lines }) => lines),
  };
}

function contractRow(
  school: DemoSchool,
  { key, type, salary, weeklyHours, yearsHere }: EmployeePlan,
): RowOf<'EmploymentContract'> {
  const [firstYear, lastYear] = school.clock.schoolYear.split('-').map(Number);
  return {
    id: school.rowId('contract', key),
    userId: school.accountId(key),
    type,
    startDate: toDateColumn(`${firstYear - yearsHere}-09-01`),
    endDate: type === 'CDD' ? toDateColumn(`${lastYear}-08-31`) : null,
    baseSalary: new Prisma.Decimal(salary),
    currency: CURRENCY,
    weeklyHours,
  };
}

function payslipOf(
  school: DemoSchool,
  { key, salary }: EmployeePlan,
  period: string,
): { slip: RowOf<'Payslip'>; lines: RowOf<'PayslipComponent'>[] } {
  const id = school.rowId('payslip', key, period);
  const baseSalary = new Prisma.Decimal(salary);
  const gross = baseSalary.add(TRAVEL_ALLOWANCE);
  const share = (rate: number) => gross.mul(rate).toDecimalPlaces(MILLIMES);
  const lines = [
    { label: 'Prime de transport', kind: 'EARNING' as const, amount: TRAVEL_ALLOWANCE },
    { label: 'CNSS', kind: 'DEDUCTION' as const, amount: share(SOCIAL_SECURITY_RATE) },
    { label: 'Impôt sur le revenu', kind: 'DEDUCTION' as const, amount: share(INCOME_TAX_RATE) },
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
