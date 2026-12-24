'use client';

import type { Route } from 'next';
import { useEffect } from 'react';

import { useRouter } from '@/i18n/routing';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** Whether this person may stay on a settings page; anyone else goes back to the dashboard. */
export function useDirectionOnly(): boolean {
  const role = useAuthStore((s) => s.user?.role);
  const router = useRouter();
  const mayStay = role === 'SCHOOL_ADMIN' || role === 'SUPER_ADMIN';
  useEffect(() => {
    if (role && !mayStay) router.replace('/dashboard' as Route);
  }, [role, mayStay, router]);
  return mayStay;
}
