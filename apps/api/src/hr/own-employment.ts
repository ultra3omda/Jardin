import type { Prisma } from '@prisma/client';

import { fromDateColumn } from '../attendance/classroom/calendar-day';
import { timeZoneOf } from '../attendance/classroom/school-clock';
import { SALARY_STEPS, stepsInForce, toldToEmployee, toSalaryStep } from './contract.mapper';
import { computeLeaveDays } from './leave-days';
import { termsOfFile } from './legal-files/employee-files.service';
import { shownLeaves } from './leaves.service';
import { PAYSLIP_PARTS, toPayslipResponse } from './payslip.mapper';
import { issuedTo } from './payslip-reader.service';
import { schoolDay } from './school-days';

/**
 * What the staff file says of one employee, for the export of their own data: what their
 * screens show them. Not the notes of the direction, nor a payslip that was not issued.
 */
export async function readOwnEmployment(
  db: Prisma.TransactionClient,
  { id: userId, tenantId }: { id: string; tenantId: string },
) {
  const timeZone = await timeZoneOf(db, tenantId);
  const day = (date: Date) => fromDateColumn(schoolDay(date, timeZone));
  const [file, contracts, leaves, payslips] = await Promise.all([
    db.employeeFile.findFirst({ where: { userId, tenantId } }),
    db.employmentContract.findMany({
      where: { userId, tenantId, deletedAt: null },
      orderBy: { startDate: 'asc' },
      select: {
        type: true,
        status: true,
        startDate: true,
        endDate: true,
        baseSalary: true,
        currency: true,
        payBasis: true,
        weeklyHours: true,
        fixedTermReason: true,
        trialEndDate: true,
        trialRenewedUntil: true,
        endedOn: true,
        endReason: true,
        createdAt: true,
        salarySteps: SALARY_STEPS,
      },
    }),
    db.leaveRequest.findMany({
      where: { ...shownLeaves(), userId, tenantId },
      orderBy: { startDate: 'asc' },
    }),
    db.payslip.findMany({
      where: { ...issuedTo(userId), tenantId },
      include: PAYSLIP_PARTS,
      orderBy: { period: 'asc' },
    }),
  ]);
  return {
    employeeFile: file ? [termsOfFile(file)] : [],
    contracts: contracts.map(({ salarySteps, ...row }) => {
      const contract = toldToEmployee(row, timeZone);
      const { trialEndDate, trialRenewedUntil, endedOn } = contract;
      return {
        ...contract,
        startDate: day(contract.startDate),
        endDate: contract.endDate && day(contract.endDate),
        trialEndDate: trialEndDate && fromDateColumn(trialEndDate),
        trialRenewedUntil: trialRenewedUntil && fromDateColumn(trialRenewedUntil),
        endedOn: endedOn && fromDateColumn(endedOn),
        salaryChanges: stepsInForce(salarySteps, timeZone).map((step) => {
          const { effectiveOn, baseSalary } = toSalaryStep(step);
          return { effectiveOn, baseSalary };
        }),
      };
    }),
    leave: leaves.map((leave) => ({
      type: leave.type,
      status: leave.deletedAt ? 'CANCELLED' : leave.status,
      startDate: day(leave.startDate),
      endDate: day(leave.endDate),
      days: computeLeaveDays(
        schoolDay(leave.startDate, timeZone),
        schoolDay(leave.endDate, timeZone),
      ),
      reason: leave.reason,
      answer: leave.reviewNote,
      answeredAt: leave.reviewedAt,
      createdAt: leave.createdAt,
    })),
    payslips: payslips.map((payslip) => {
      const { period, status, issuedAt, components, ...rest } = toPayslipResponse(payslip, {
        showsNotes: false,
      });
      const { baseSalary, grossSalary, totalDeductions, netSalary, currency } = rest;
      return {
        period,
        status,
        issuedAt,
        baseSalary,
        lines: components.map(({ label, kind, amount }) => ({ label, kind, amount })),
        grossSalary,
        totalDeductions,
        netSalary,
        currency,
      };
    }),
  };
}
