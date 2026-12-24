import type { PayslipComponent, Prisma } from '@prisma/client';

import type { CancelledPayslipDto, PayslipResponseDto } from './dto/payslip.dto';
import { EMPLOYEE, employeeFields } from './employee';

/** Whose the payslip is, and its lines: the earnings, then the deductions, each as entered. */
export const PAYSLIP_PARTS = {
  components: { orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }] },
  employee: EMPLOYEE,
} satisfies Prisma.PayslipInclude;

export type PayslipRow = Prisma.PayslipGetPayload<{ include: typeof PAYSLIP_PARTS }>;

export const amountsOf = (row: PayslipRow) => ({
  baseSalary: row.baseSalary.toString(),
  grossSalary: row.grossSalary.toString(),
  totalDeductions: row.totalDeductions.toString(),
  netSalary: row.netSalary.toString(),
  currency: row.currency,
});

export const lineOf = ({ label, kind, amount }: PayslipComponent) => ({
  label,
  kind,
  amount: amount.toString(),
});

export function toPayslipResponse(
  row: PayslipRow,
  { showsNotes }: { showsNotes: boolean },
): PayslipResponseDto {
  return {
    id: row.id,
    userId: row.userId,
    ...employeeFields(row.employee),
    period: row.period,
    ...amountsOf(row),
    // Only an issued payslip can still be read once removed: it was cancelled.
    status: row.deletedAt ? 'CANCELLED' : row.status,
    issuedAt: row.issuedAt?.toISOString() ?? null,
    notes: showsNotes ? row.notes : null,
    components: row.components.map((component) => ({ id: component.id, ...lineOf(component) })),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const PAYSLIP_CANCELLED = 'payslip.cancelled';

/**
 * What an issued payslip said, for the trace of its cancellation. The month has one row for
 * each employee, which serves again for the payslip that replaces it: only the trace remains.
 */
export const snapshotOf = (row: PayslipRow) => ({
  ...amountsOf(row),
  issuedAt: row.issuedAt?.toISOString() ?? null,
  components: row.components.map(lineOf),
});

export function toCancelledVersion(trace: {
  metadata: Prisma.JsonValue;
  createdAt: Date;
}): CancelledPayslipDto {
  const { reason, issuedAt, baseSalary, grossSalary, totalDeductions, netSalary } =
    trace.metadata as unknown as ReturnType<typeof snapshotOf> & { reason: string };
  return {
    reason,
    issuedAt,
    cancelledAt: trace.createdAt.toISOString(),
    baseSalary,
    grossSalary,
    totalDeductions,
    netSalary,
  };
}
