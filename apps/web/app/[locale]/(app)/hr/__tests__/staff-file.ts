import type { EmploymentContract, LeaveRequest, Payslip } from '@/lib/api/hr';
import type { EmployeeFile } from '@/lib/api/legal-files';
import { anAccount, closed } from '@/components/accounts/__tests__/an-account';

/** What the API answers about the people who work at the school, for the tests of these screens. */

const WRITTEN = { createdAt: '2026-09-01T08:00:00.000Z', updatedAt: '2026-09-01T08:00:00.000Z' };

export const SALMA = anAccount('salma', 'Salma', { role: 'TEACHER' });
export const AMINE = anAccount('amine', 'Amine', { role: 'STAFF' });
/** Left on 30 November 2026. */
export const RIM = anAccount('rim', 'Rim', { role: 'TEACHER', ...closed });

const ofSalma = {
  userId: 'salma',
  employeeName: 'Salma Gharbi',
  employeeActive: true,
  employeeHasAccess: true,
};
export const ofRim = {
  userId: 'rim',
  employeeName: 'Rim Gharbi',
  employeeActive: false,
  employeeHasAccess: true,
};

/** The same two, to read these screens in Arabic: she works at the school, he has left. */
export const ofLeila = {
  userId: 'leila',
  employeeName: 'ليلى منصور',
  employeeActive: true,
  employeeHasAccess: true,
};
export const ofSami = {
  userId: 'sami',
  employeeName: 'سامي منصور',
  employeeActive: false,
  employeeHasAccess: true,
};

export function aContract(overrides: Partial<EmploymentContract> = {}): EmploymentContract {
  return {
    id: 'contract-1',
    ...ofSalma,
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
    baseSalary: '1250.5',
    salarySteps: [],
    currency: 'TND',
    weeklyHours: 30,
    notes: null,
    ...WRITTEN,
    ...overrides,
  };
}

export function aLeave(overrides: Partial<LeaveRequest> = {}): LeaveRequest {
  return {
    id: 'leave-1',
    ...ofSalma,
    type: 'PAID',
    status: 'PENDING',
    startDate: '2027-01-04T00:00:00.000Z',
    endDate: '2027-01-06T00:00:00.000Z',
    days: 3,
    reason: 'Mariage de ma sœur',
    reviewNote: null,
    reviewedById: null,
    reviewedAt: null,
    ...WRITTEN,
    ...overrides,
  };
}

export function aPayslip(overrides: Partial<Payslip> = {}): Payslip {
  return {
    id: 'payslip-1',
    ...ofSalma,
    period: '2026-11',
    baseSalary: '1250.5',
    grossSalary: '1250.5',
    totalDeductions: '0',
    netSalary: '1250.5',
    currency: 'TND',
    status: 'DRAFT',
    issuedAt: null,
    notes: null,
    components: [],
    cancelledVersions: [],
    ...WRITTEN,
    ...overrides,
  };
}

/** A page of a list, all of it on the first one. */
export const allOf = <T>(...items: T[]) => ({ items, total: items.length, page: 1, pageSize: 25 });

/** The people of the school: those whose account is closed are only listed on request. */
export function peopleRoutes(teachers = [SALMA, RIM], staff = [AMINE]) {
  const list =
    (people: typeof teachers) =>
    ({ query }: { query: URLSearchParams }) => {
      const wantsAll = query.get('includeInactive') === 'true';
      return allOf(...people.filter(({ deletedAt }) => wantsAll || !deletedAt));
    };
  return { 'GET /api/teachers': list(teachers), 'GET /api/users/staff': list(staff) };
}

/** A legal file with everything in it. Its numbers are nobody's. */
export function aLegalFile(overrides: Partial<EmployeeFile> = {}): EmployeeFile {
  return {
    ...ofSalma,
    role: 'TEACHER',
    missing: [],
    idCardNumber: '01234567',
    cnssNumber: '1234567890',
    insuredName: null,
    birthDate: '1990-04-12',
    address: '12 rue des Jasmins, Sfax',
    hireDate: '2024-09-01',
    jobTitle: 'Enseignante',
    category: 'Catégorie 5',
    isHeadOfFamily: false,
    dependentChildren: 0,
    studentChildren: 0,
    disabledChildren: 0,
    familyProofsOn: null,
    taxRegime: 'SCALE',
    paymentMode: 'TRANSFER',
    rib: '99001000000000000165',
    ...overrides,
  };
}
