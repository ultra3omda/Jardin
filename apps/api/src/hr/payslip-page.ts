import { isoDateIn } from '@ecole-saas/shared';
import { TenantType, UserRole } from '@prisma/client';

import type { PayslipResponseDto } from './dto/payslip.dto';
import type { PayslipDocumentProps } from './templates/payslip-document';

export interface PayslipContext {
  schoolName: string;
  schoolType: TenantType;
  timeZone: string;
  employeeRole: UserRole;
}

const MILLIMES = 3;
/** The fonts of a PDF have no narrow space: written with an ordinary one. */
const THOUSANDS = /\B(?=(\d{3})+(?!\d))/g;

/** `1200.5` printed as `1 200,500 TND`. From the text of the amount: no digit is ever lost. */
export function printedAmount(amount: string, currency: string): string {
  const [whole = '0', millimes = ''] = amount.replace('-', '').split('.');
  const sign = amount.startsWith('-') ? '-' : '';
  const grouped = whole.replace(THOUSANDS, ' ');
  return `${sign}${grouped},${millimes.padEnd(MILLIMES, '0')} ${currency}`;
}

/** `2026-10` in words. */
export function monthInWords(period: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${period}-01T00:00:00.000Z`));
}

function roleOf({ employeeRole, schoolType }: PayslipContext): string {
  if (employeeRole !== UserRole.TEACHER) return 'Personnel';
  return schoolType === TenantType.KINDERGARTEN ? 'Personnel éducatif' : 'Personnel enseignant';
}

function printedDay(instant: string, timeZone: string): string {
  return isoDateIn(timeZone, new Date(instant)).split('-').reverse().join('/');
}

/** What is printed of a payslip, everything written as it is read on paper. */
export function toPayslipPage(
  payslip: PayslipResponseDto,
  context: PayslipContext,
): PayslipDocumentProps {
  const { currency, status, issuedAt, cancelledVersions = [] } = payslip;
  const amount = (value: string): string => printedAmount(value, currency);
  const day = (instant: string): string => printedDay(instant, context.timeZone);
  const cancelled = cancelledVersions.at(-1);

  return {
    schoolName: context.schoolName,
    employeeName: payslip.employeeName,
    employeeRole: roleOf(context),
    month: monthInWords(payslip.period),
    issuedOn: issuedAt ? day(issuedAt) : null,
    warning: warningOf(status, cancelled && `${day(cancelled.cancelledAt)} : ${cancelled.reason}`),
    replaces:
      status === 'ISSUED' && cancelled?.issuedAt
        ? `Remplace la fiche émise le ${day(cancelled.issuedAt)}, annulée le ${day(cancelled.cancelledAt)}.`
        : null,
    baseSalary: amount(payslip.baseSalary),
    lines: payslip.components.map((line) => ({
      label: line.label,
      isDeduction: line.kind === 'DEDUCTION',
      amount: amount(line.amount),
    })),
    grossSalary: amount(payslip.grossSalary),
    totalDeductions: amount(payslip.totalDeductions),
    netSalary: amount(payslip.netSalary),
  };
}

function warningOf(status: PayslipResponseDto['status'], cancellation = ''): string | null {
  if (status === 'DRAFT') return "Brouillon : cette fiche n'est pas encore émise.";
  if (status === 'CANCELLED') return `Cette fiche a été annulée le ${cancellation}`;
  return null;
}
