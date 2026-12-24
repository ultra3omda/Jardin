import { Prisma, type PayslipComponent } from '@prisma/client';

export type PayslipLine = Pick<PayslipComponent, 'kind' | 'amount'>;

export interface PayslipTotals {
  grossSalary: Prisma.Decimal;
  totalDeductions: Prisma.Decimal;
  netSalary: Prisma.Decimal;
}

/**
 * Gross = base + earnings, net = gross − deductions, to the millime. Neither the social
 * contributions (CNSS) nor the income tax are computed: the payslip says so.
 */
export function computePayslipTotals(
  baseSalary: Prisma.Decimal,
  lines: readonly PayslipLine[],
): PayslipTotals {
  const sumOf = (kind: PayslipLine['kind']): Prisma.Decimal =>
    lines
      .filter((line) => line.kind === kind)
      .reduce((sum, { amount }) => sum.add(amount), new Prisma.Decimal(0));

  const grossSalary = baseSalary.add(sumOf('EARNING'));
  const totalDeductions = sumOf('DEDUCTION');
  return { grossSalary, totalDeductions, netSalary: grossSalary.sub(totalDeductions) };
}
