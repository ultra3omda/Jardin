'use client';

import type { ReactNode } from 'react';

import { Notice } from '@/components/ui/notice';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useAuthStore } from '@/lib/auth/use-auth-store';

interface Props {
  /** What the others read: « L'inscription des élèves est réservée à la direction. » */
  refusal: string;
  children: ReactNode;
}

/**
 * A screen of the direction. The API refuses the others anyway: this says so before they fill
 * anything in, and mounts nothing that would ask it for data.
 */
export function DirectionOnly({ refusal, children }: Props) {
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const role = useAuthStore((s) => s.user?.role);

  if (!isHydrated) return <TableSkeleton rows={4} cols={2} />;
  if (role !== 'SCHOOL_ADMIN') {
    // It was there with the page: nothing to interrupt a screen reader for.
    return <Notice announce={false}>{refusal}</Notice>;
  }
  return <>{children}</>;
}
