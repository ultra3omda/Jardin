'use client';

import { isUndeliverableEmail } from '@ecole-saas/shared';
import { useLocale } from 'next-intl';

import { listStaffAccounts, type StaffUser } from '@/lib/api/staff';
import { listTeacherAccounts } from '@/lib/api/teachers';
import { useResource } from '@/lib/hooks/use-resource';
import { PERIOD } from '@/lib/validation/hr.schemas';

import type { EmployeeOption } from './employee-select';

/** The key of the accounts of the staff, those that are closed included. */
export const STAFF_ACCOUNTS_KEY = ['staff', 'accounts'] as const;

export interface Employees {
  /** Those who work at the school, by name. */
  active: StaffUser[];
  /** Those who left: their last payslips are still to be made. */
  former: StaffUser[];
  isError: boolean;
  refetch: () => void;
}

const nameOf = ({ firstName, lastName }: StaffUser): string => `${firstName} ${lastName}`;

/** The teachers and the rest of the staff: those who can have a contract. */
export function useEmployees(): Employees {
  const locale = useLocale();
  const teachers = useResource(['teachers', 'accounts'], listTeacherAccounts);
  const staff = useResource(STAFF_ACCOUNTS_KEY, listStaffAccounts);
  const people = [...(teachers.data?.items ?? []), ...(staff.data?.items ?? [])].sort((a, b) =>
    nameOf(a).localeCompare(nameOf(b), locale),
  );
  return {
    active: people.filter(({ deletedAt }) => !deletedAt),
    former: people.filter(({ deletedAt }) => deletedAt),
    isError: teachers.isError || staff.isError,
    refetch: () => {
      teachers.refetch();
      staff.refetch();
    },
  };
}

/** A notice period may be paid for some months after somebody has left. */
const NOTICE_MONTHS = 3;

/** Those who left and may still be paid for a month: their contract has the last word. */
export function payableIn(period: string, former: readonly StaffUser[]): StaffUser[] {
  // Where a month is typed as a text, it is not one yet at each key.
  if (!PERIOD.test(period)) return [];
  const [year, month] = period.split('-').map(Number);
  const since = new Date(Date.UTC(year, month - 1 - NOTICE_MONTHS)).toISOString();
  return former.filter(({ deletedAt }) => deletedAt && deletedAt >= since);
}

/** The address tells two people of the same name apart, unless an import had to invent it. */
export const employeeOption = (person: StaffUser): EmployeeOption => ({
  id: person.id,
  label: isUndeliverableEmail(person.email)
    ? nameOf(person)
    : `${nameOf(person)} (${person.email})`,
});
