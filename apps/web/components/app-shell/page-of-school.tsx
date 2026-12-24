'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { Elsewhere } from '@/components/hr/elsewhere';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { isForPrimaryOnly } from '@/lib/nav/page-of-school';

/**
 * The page that was asked for, when the school has a use for it. Somebody of a nursery who has the
 * address of the report cards reads why it is not for them, instead of an empty list.
 */
export function PageOfSchool({ children }: { children: ReactNode }) {
  const role = useAuthStore((s) => s.user?.role);
  const type = useAuthStore((s) => s.tenant?.type);
  const pathname = usePathname() ?? '';

  if (!role || type !== 'KINDERGARTEN' || !isForPrimaryOnly(role, pathname)) return <>{children}</>;
  return (
    <Elsewhere
      title="Page des écoles primaires"
      text="Un jardin d'enfants n'utilise pas cette page. Retrouvez les vôtres dans le menu ou sur le"
      link={{ href: '/dashboard', label: 'tableau de bord' }}
    />
  );
}
