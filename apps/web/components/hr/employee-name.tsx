import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import type { OfEmployee } from '@/lib/api/hr';

const light = (words: ReactNode) => (
  <span className="font-normal text-muted-foreground">{words}</span>
);

/** Who an entry is about, and whether they still work here. */
export function EmployeeName({ of: { employeeName: name, employeeActive } }: { of: OfEmployee }) {
  const t = useTranslations('hr');
  return <>{employeeActive ? name : t.rich('whoLeft', { name, light })}</>;
}
