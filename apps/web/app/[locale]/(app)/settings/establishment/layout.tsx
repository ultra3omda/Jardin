import type { ReactNode } from 'react';

import { SchoolOnly } from '@/components/admin/school-only';

export default function EstablishmentLayout({ children }: { children: ReactNode }) {
  return <SchoolOnly title="Établissement">{children}</SchoolOnly>;
}
