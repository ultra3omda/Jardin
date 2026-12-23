import type { ReactNode } from 'react';

import { SchoolOnly } from '@/components/admin/school-only';

export default function BrandingLayout({ children }: { children: ReactNode }) {
  return <SchoolOnly title="Apparence de votre école">{children}</SchoolOnly>;
}
