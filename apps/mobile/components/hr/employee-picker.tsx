import { Picker, type PickerOption } from '@klasso/ui-mobile';
import { ChoicesNotLoaded } from '@/components/school-life/choices-not-loaded';
import type { Employees } from './use-employees';

interface EmployeePickerProps {
  label?: string;
  employees: Pick<Employees, 'isLoading' | 'isError' | 'refetch'>;
  options: PickerOption[];
  value: string;
  onChange: (userId: string) => void;
  error?: string;
}

/** Chooses somebody of the staff. When they could not be loaded it says so, and asks again. */
export function EmployeePicker({
  label = 'Employé',
  employees: { isLoading, isError, refetch },
  ...choice
}: EmployeePickerProps) {
  if (isError) {
    return <ChoicesNotLoaded message="Impossible de charger les employés." onRetry={refetch} />;
  }
  return (
    <Picker
      label={label}
      required
      placeholder={isLoading ? 'Chargement…' : 'Choisir…'}
      emptyText="Aucun employé ne correspond."
      {...choice}
    />
  );
}
