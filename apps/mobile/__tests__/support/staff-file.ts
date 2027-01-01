/** Entries of the staff file, as the API answers them. */
import type { EmploymentContract, LeaveRequest, Payslip } from '@/lib/api/hr';

const WRITTEN = { createdAt: '2026-09-01T08:00:00.000Z', updatedAt: '2026-09-01T08:00:00.000Z' };
const SONIA = {
  userId: 'sonia',
  employeeName: 'Sonia Ayari',
  employeeActive: true,
  employeeHasAccess: true,
};

export function contractOf(changes: Partial<EmploymentContract> = {}): EmploymentContract {
  return {
    ...WRITTEN,
    ...SONIA,
    id: 'contract-1',
    type: 'CDI',
    status: 'ACTIVE',
    startDate: '2026-09-01T00:00:00.000Z',
    endDate: null,
    fixedTermReason: null,
    trialEndDate: null,
    trialRenewedUntil: null,
    endedOn: null,
    endReason: null,
    payBasis: 'MONTHLY',
    baseSalary: '1450.5',
    salarySteps: [],
    currency: 'TND',
    weeklyHours: 35,
    notes: null,
    ...changes,
  };
}

export function leaveOf(changes: Partial<LeaveRequest> = {}): LeaveRequest {
  return {
    ...WRITTEN,
    ...SONIA,
    id: 'leave-1',
    type: 'PAID',
    status: 'PENDING',
    startDate: '2027-01-04T00:00:00.000Z',
    endDate: '2027-01-06T00:00:00.000Z',
    days: 3,
    reason: null,
    reviewNote: null,
    ...changes,
  };
}

export function payslipOf(changes: Partial<Payslip> = {}): Payslip {
  return {
    ...WRITTEN,
    ...SONIA,
    id: 'payslip-1',
    period: '2026-11',
    currency: 'TND',
    status: 'DRAFT',
    issuedAt: null,
    baseSalary: '1450.5',
    grossSalary: '1450.5',
    totalDeductions: '0',
    netSalary: '1450.5',
    components: [],
    cancelledVersions: [],
    ...changes,
  };
}

export const pageOf = <T>(...items: T[]) => ({ items, total: items.length, page: 1, pageSize: 25 });

function account(id: string, firstName: string, lastName: string, deletedAt: string | null = null) {
  const email = `${firstName}.${lastName}@school.test`.toLowerCase();
  return { id, firstName, lastName, email, createdAt: WRITTEN.createdAt, deletedAt };
}

/** A teacher, a cook, and a guard who left on 15 October. */
export const STAFF_ROUTES = {
  'GET /api/users/teachers': () => pageOf(account('sonia', 'Sonia', 'Ayari')),
  'GET /api/users/staff': () =>
    pageOf(
      account('karim', 'Karim', 'Jebali'),
      account('hedi', 'Hédi', 'Mansour', '2026-10-15T09:00:00.000Z'),
    ),
};
