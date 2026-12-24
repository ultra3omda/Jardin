import type { OfEmployee } from '@/lib/api/hr';

/** Who an entry is about, and whether they still work here. */
export function EmployeeName({ of: { employeeName, employeeActive } }: { of: OfEmployee }) {
  return (
    <>
      {employeeName}
      {!employeeActive && <span className="font-normal text-muted-foreground"> (parti)</span>}
    </>
  );
}
