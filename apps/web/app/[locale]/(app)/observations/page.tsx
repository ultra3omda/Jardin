'use client';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { FamilyObservations } from './family-observations';
import { ObservationsClient } from './observations-client';

export default function ObservationsPage() {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  return isParent ? <FamilyObservations /> : <ObservationsClient />;
}
