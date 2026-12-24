import { useTranslations } from 'next-intl';

import { ChoicesNotLoaded } from '@/components/crud/choices-not-loaded';

/** At the top of a window where an employee is chosen. */
export function EmployeesNotLoaded({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations('hr');
  return (
    <div className="mb-4">
      <ChoicesNotLoaded message={t('employeesNotLoaded')} onRetry={onRetry} />
    </div>
  );
}
