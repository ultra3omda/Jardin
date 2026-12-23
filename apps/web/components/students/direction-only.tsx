'use client';

import type { ReactNode } from 'react';

import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useAuthStore } from '@/lib/auth/use-auth-store';

interface Props {
  /** What the others read: "l'inscription des élèves est réservée à la direction." */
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
    return (
      <p className="rounded-md border border-ambre-300 bg-accent px-4 py-3 text-sm text-accent-foreground">
        Accès non autorisé : {refusal}
      </p>
    );
  }
  return <>{children}</>;
}
