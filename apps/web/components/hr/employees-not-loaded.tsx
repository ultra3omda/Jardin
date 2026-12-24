import { ChoicesNotLoaded } from '@/components/crud/choices-not-loaded';

/** At the top of a window where an employee is chosen. */
export function EmployeesNotLoaded({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mb-4">
      <ChoicesNotLoaded message="Impossible de charger la liste des employés." onRetry={onRetry} />
    </div>
  );
}
