import { useTranslation } from 'react-i18next';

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
  label,
  employees: { isLoading, isError, refetch },
  ...choice
}: EmployeePickerProps) {
  const { t } = useTranslation();
  if (isError) return <ChoicesNotLoaded message={t('hr.employeesNotLoaded')} onRetry={refetch} />;
  return (
    <Picker
      label={label ?? t('hr.employee')}
      required
      placeholder={t(isLoading ? 'fields.loading' : 'fields.choose')}
      emptyText={t('hr.noEmployeeFound')}
      {...choice}
    />
  );
}
