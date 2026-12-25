/**
 * Web-side mirror of the API's auth DTOs. We don't import them from the
 * API package because Prisma generates them and we don't want the web
 * to depend on Prisma. Keep these in sync with apps/api/src/auth/dto/.
 */

export type UserRole =
  | 'SUPER_ADMIN'
  | 'COMMERCIAL'
  | 'SCHOOL_ADMIN'
  | 'TEACHER'
  | 'PARENT'
  | 'STAFF';
export type Locale = 'fr' | 'en' | 'ar' | 'es';
export type TenantType = 'KINDERGARTEN' | 'PRIMARY_SCHOOL' | 'MIXED';
export type TenantStatus = 'PENDING_ONBOARDING' | 'ACTIVE' | 'SUSPENDED';

/** Platform-level roles that never belong to an organization (tenantId null). */
export const PLATFORM_ROLES: readonly UserRole[] = ['SUPER_ADMIN', 'COMMERCIAL'];

export interface AuthUser {
  id: string;
  tenantId: string | null;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  locale: Locale;
}

/** What the school chose of its look, as the database keeps it: read it with `brandOf`. */
export type AuthTenantBrand = Record<string, unknown> | null;

export interface AuthTenant {
  id: string;
  name: string;
  slug: string;
  type: TenantType;
  locale: Locale;
  timezone: string;
  brand: AuthTenantBrand;
  /** GTM — organization lifecycle status. */
  status?: TenantStatus;
  /** GTM — false ⇒ force the SCHOOL_ADMIN through the blocking onboarding wizard. */
  onboardingCompleted?: boolean;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
  tenant: AuthTenant | null;
}

/** What the web sends to the browser — refresh token stripped out. */
export interface AuthSessionResponse {
  accessToken: string;
  user: AuthUser;
  tenant: AuthTenant | null;
}

export interface MeResponse {
  user: AuthUser;
  tenant: AuthTenant | null;
}
