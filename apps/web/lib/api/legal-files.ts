import type { EmployeeFileNeed, EmployerNeed } from '@ecole-saas/shared';

import { useResource } from '@/lib/hooks/use-resource';

import { HR_KEY, type OfEmployee } from './hr';
import { apiGet, apiPatch } from './http';
import type { PageRequest } from './list-page';
import type { Page } from './page';
import { withQuery } from './query-string';

// What the law asks the school to know of its employees, and of itself as their employer.

const FILES = '/api/hr/employee-files';
const EMPLOYER = '/api/hr/employer';

export const EMPLOYEE_FILES_KEY = [...HR_KEY, 'employee-files'] as const;
export const EMPLOYER_KEY = [...HR_KEY, 'employer'] as const;

// ─── Employees ───────────────────────────────────────────────────────────────
/** The scale of the income tax, or the flat deduction of those who only come for some hours. */
export type TaxRegime = 'SCALE' | 'FLAT_15';
export type SalaryPaymentMode = 'TRANSFER' | 'CHECK' | 'CASH';

/** A file in the list: whose it is and what it lacks, none of its numbers. */
export interface EmployeeFileSummary extends OfEmployee {
  role: 'TEACHER' | 'STAFF';
  jobTitle: string | null;
  /** In the order of the form. */
  missing: EmployeeFileNeed[];
}

/** The days are days of the calendar: `2024-09-01`. */
export interface EmployeeFileTerms {
  idCardNumber: string | null;
  cnssNumber: string | null;
  insuredName: string | null;
  birthDate: string | null;
  address: string | null;
  hireDate: string | null;
  jobTitle: string | null;
  category: string | null;
  isHeadOfFamily: boolean;
  dependentChildren: number;
  studentChildren: number;
  disabledChildren: number;
  familyProofsOn: string | null;
  taxRegime: TaxRegime;
  paymentMode: SalaryPaymentMode | null;
  rib: string | null;
}

export interface EmployeeFile extends EmployeeFileSummary, EmployeeFileTerms {}

export const listEmployeeFiles = (token: string, request: PageRequest) =>
  apiGet<Page<EmployeeFileSummary>>(withQuery(FILES, { ...request }), token);

const keyOfFile = (userId: string) => [...EMPLOYEE_FILES_KEY, 'of', userId] as const;

/** An employee may read their own; the direction reads everybody's. */
export const useEmployeeFile = (userId: string) =>
  useResource<EmployeeFile>(keyOfFile(userId), (token) => apiGet(`${FILES}/${userId}`, token));

/** What is left out stays as it is; `null` empties it. */
export const changeEmployeeFile = (
  token: string,
  userId: string,
  changes: Partial<EmployeeFileTerms>,
) => apiPatch<EmployeeFile>(`${FILES}/${userId}`, token, changes);

// ─── The school ──────────────────────────────────────────────────────────────
export interface EmployerTerms {
  legalName: string | null;
  legalRepresentative: string | null;
  cnssNumber: string | null;
  cnssOperationCode: string | null;
  /** In ten-thousandths: 50 is 0.5 %. */
  workAccidentRate: number | null;
  weeklyHours: number | null;
  sectorAgreement: string | null;
  owesTrainingTax: boolean | null;
  owesHousingFund: boolean | null;
  payDay: number | null;
}

export interface EmployerProfile extends EmployerTerms {
  /** The address too, which is kept with the contact details of the school. */
  missing: EmployerNeed[];
}

export const useEmployer = () =>
  useResource<EmployerProfile>(EMPLOYER_KEY, (token) => apiGet(EMPLOYER, token));

export const changeEmployer = (token: string, changes: Partial<EmployerTerms>) =>
  apiPatch<EmployerProfile>(EMPLOYER, token, changes);
