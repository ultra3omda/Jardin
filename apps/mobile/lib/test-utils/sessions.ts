import type { AuthSessionResponse, AuthTenant, AuthUser } from '@/lib/auth/types';
import { fakeAccessToken } from './fake-api';

export const TEACHER: AuthUser = {
  id: 'user-teacher',
  tenantId: 'tenant-1',
  email: 'enseignante@ecole.test',
  firstName: 'Amel',
  lastName: 'Trabelsi',
  role: 'TEACHER',
  locale: 'fr',
};

export const PARENT: AuthUser = {
  ...TEACHER,
  id: 'user-parent',
  email: 'parent@ecole.test',
  role: 'PARENT',
};

export const SCHOOL: AuthTenant = {
  id: 'tenant-1',
  name: 'École Les Jasmins',
  slug: 'les-jasmins',
  type: 'PRIMARY_SCHOOL',
  locale: 'fr',
  timezone: 'Africa/Tunis',
  brand: null,
  status: 'ACTIVE',
  onboardingCompleted: true,
};

/** The body of a successful login or refresh; `label` tells successive tokens apart. */
export function sessionOf(user: AuthUser, label: string): AuthSessionResponse {
  return {
    accessToken: fakeAccessToken(user.id, label),
    refreshToken: `refresh-token-${label}`,
    user,
    tenant: user.tenantId ? SCHOOL : null,
  };
}
