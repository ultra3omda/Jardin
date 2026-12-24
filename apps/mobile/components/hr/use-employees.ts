import type { PickerOption } from '@klasso/ui-mobile';
import { useAccounts } from '@/lib/api/accounts';
import type { StaffUser } from '@/lib/api/staff';
import { emailText } from '@/lib/email-text';
import i18n, { currentIntlLocale } from '@/lib/i18n';

const nameOf = ({ firstName, lastName }: StaffUser): string => `${firstName} ${lastName}`;

/** The teachers and the rest of the staff: those who can have a contract. */
export function useEmployees() {
  const teachers = useAccounts('teachers');
  const staff = useAccounts('staff');
  const readers = currentIntlLocale();
  const people = [...(teachers.data ?? []), ...(staff.data ?? [])].sort((a, b) =>
    nameOf(a).localeCompare(nameOf(b), readers),
  );
  return {
    /** Those who work at the school, by name. */
    active: people.filter(({ deletedAt }) => !deletedAt),
    /** Those who left: their last payslips are still to be made. */
    former: people.filter(({ deletedAt }) => deletedAt),
    isLoading: teachers.isPending || staff.isPending,
    isError: teachers.isLoadingError || staff.isLoadingError,
    refetch: () => {
      void teachers.refetch();
      void staff.refetch();
    },
  };
}

export type Employees = ReturnType<typeof useEmployees>;

/** The address tells two people of the same name apart. */
export const employeeOption = (person: StaffUser): PickerOption => ({
  value: person.id,
  label: nameOf(person),
  hint: emailText(person.email, i18n.t),
});
