'use client';

import { Suspense } from 'react';

import { useAuthStore } from '@/lib/auth/use-auth-store';
import { ParentAttendance } from './parent-attendance';
import { RollCall } from './roll-call';

export default function AbsencesPage() {
  const isParent = useAuthStore((s) => s.user?.role) === 'PARENT';
  return isParent ? (
    <ParentAttendance />
  ) : (
    <Suspense>
      <RollCall />
    </Suspense>
  );
}
