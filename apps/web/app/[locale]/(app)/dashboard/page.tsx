'use client';

import { useEffect } from 'react';

import { SchoolDashboard } from '@/components/dashboard/school-dashboard';
import { useRouter } from '@/i18n/routing';
import type { UserRole } from '@/lib/auth/types';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { dashboardOf } from '@/lib/dashboard/config';

/** The people of the platform have no school: they start where all the schools are. */
const PLATFORM_HOME: Partial<Record<UserRole, string>> = {
  SUPER_ADMIN: '/admin',
  COMMERCIAL: '/commercial',
};

export default function DashboardPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const school = useAuthStore((s) => s.tenant?.type ?? null);
  const home = user ? PLATFORM_HOME[user.role] : undefined;

  useEffect(() => {
    if (home) router.replace(home);
  }, [home, router]);

  const dashboard = user && dashboardOf(user.role, school);
  if (!dashboard) return null;
  return <SchoolDashboard user={user} dashboard={dashboard} />;
}
