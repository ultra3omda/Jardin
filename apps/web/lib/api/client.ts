'use client';

import type { Locale, TenantBrand } from '@ecole-saas/shared';

import type { AuthSessionResponse, MeResponse } from '@/lib/auth/types';
import type {
  ForgotPasswordFormValues,
  LoginFormValues,
  RegisterFormValues,
} from '@/lib/validation/auth.schemas';

import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiPostPublic,
  sendToStorage,
  type UploadedFile,
} from './http';

export { ApiError } from './http';

/**
 * The web calls its OWN Next.js Route Handlers (NOT the NestJS API directly),
 * because the Route Handlers proxy auth + manage the httpOnly refresh cookie.
 */
const PROXY_BASE = '/api/auth';
const USERS_PROXY_BASE = '/api/users';

export async function login(values: LoginFormValues): Promise<AuthSessionResponse> {
  const body: Record<string, unknown> = { ...values };
  if (!body.tenantSlug) delete body.tenantSlug;
  return apiPostPublic(`${PROXY_BASE}/login`, body);
}

// V7 — Demo login (1-click auto-login for showcased personas).
// Rate-limited 60/h/IP on the server. Returns the same session shape as login().

export type DemoPersona =
  | 'admin-primary'
  | 'admin-kindergarten'
  | 'teacher-primary'
  | 'teacher-kindergarten'
  | 'parent-primary'
  | 'parent-kindergarten'
  | 'staff'
  | 'staff-kindergarten';

export async function demoLogin(persona: DemoPersona): Promise<AuthSessionResponse> {
  return apiPostPublic(`${PROXY_BASE}/demo-login`, { persona });
}

/** The account opens in the language of the page, and so does a school that is created with it. */
export async function register(
  { tenant, admin, ...invitation }: RegisterFormValues,
  locale: Locale,
): Promise<AuthSessionResponse> {
  return apiPostPublic(`${PROXY_BASE}/register`, {
    ...invitation,
    ...(tenant && { tenant: { ...tenant, locale } }),
    admin: { ...admin, locale },
  });
}

export async function refresh(): Promise<AuthSessionResponse> {
  // The server has used up the previous cookie by the time it answers: the
  // browser must receive the next one even if the page is closed meanwhile.
  return apiPostPublic(`${PROXY_BASE}/refresh`, undefined, { keepalive: true });
}

export async function logout(): Promise<void> {
  return apiPostPublic(`${PROXY_BASE}/logout`);
}

export async function me(accessToken: string): Promise<MeResponse> {
  return apiGet(`${PROXY_BASE}/me`, accessToken);
}

export async function verifyEmail(token: string): Promise<{ verified: true; userId: string }> {
  return apiPostPublic(`${PROXY_BASE}/email/verify`, { token });
}

export async function resendVerificationEmail(accessToken: string): Promise<void> {
  return apiPost(`${PROXY_BASE}/email/resend`, accessToken);
}

export async function forgotPassword(values: ForgotPasswordFormValues): Promise<void> {
  // Normalise empty optional tenantSlug to undefined for the API
  const payload = {
    email: values.email,
    ...(values.tenantSlug && values.tenantSlug.length > 0 ? { tenantSlug: values.tenantSlug } : {}),
  };
  return apiPostPublic(`${PROXY_BASE}/password/forgot`, payload);
}

export async function resetPassword(args: {
  token: string;
  newPassword: string;
}): Promise<{ success: true; userId: string }> {
  return apiPostPublic(`${PROXY_BASE}/password/reset`, args);
}

// V1.5 — /api/users/me* endpoints
// =============================================================================

export async function getProfile(accessToken: string): Promise<MeResponse> {
  return apiGet(`${USERS_PROXY_BASE}/me`, accessToken);
}

export async function updateProfile(
  accessToken: string,
  values: { firstName?: string; lastName?: string; locale?: string },
): Promise<MeResponse> {
  return apiPatch(`${USERS_PROXY_BASE}/me`, accessToken, values);
}

export async function changeMyPassword(
  accessToken: string,
  values: { currentPassword: string; newPassword: string },
): Promise<void> {
  return apiPost(`${USERS_PROXY_BASE}/me/password`, accessToken, values);
}

export interface SessionListItem {
  id: string;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
  expiresAt: string;
}

export async function listSessions(accessToken: string): Promise<SessionListItem[]> {
  return apiGet(`${USERS_PROXY_BASE}/me/sessions`, accessToken);
}

export async function revokeSession(accessToken: string, sessionId: string): Promise<void> {
  return apiDelete(`${USERS_PROXY_BASE}/me/sessions/${sessionId}`, accessToken);
}

/** Everything kept about the person signed in, as one document. */
export async function exportOwnData(accessToken: string): Promise<Record<string, unknown>> {
  return apiPost(`${USERS_PROXY_BASE}/me/export`, accessToken);
}

export async function deleteAccount(accessToken: string, currentPassword: string): Promise<void> {
  return apiPost(`${USERS_PROXY_BASE}/me/delete`, accessToken, { currentPassword });
}

// ============================================================================
// V10 — Notification delivery preferences (push / email)
// ============================================================================

export interface NotificationPreferences {
  pushEnabled: boolean;
  emailNotificationsEnabled: boolean;
  /** Whether a mobile push token is currently registered for this account. */
  pushRegistered: boolean;
}

export async function getNotificationPreferences(
  accessToken: string,
): Promise<NotificationPreferences> {
  return apiGet(`${USERS_PROXY_BASE}/me/notification-preferences`, accessToken);
}

export async function updateNotificationPreferences(
  accessToken: string,
  values: { pushEnabled?: boolean; emailNotificationsEnabled?: boolean },
): Promise<NotificationPreferences> {
  return apiPatch(`${USERS_PROXY_BASE}/me/notification-preferences`, accessToken, values);
}

// ============================================================================
// V1.6 — Tenant branding (admin)
// ============================================================================

const ADMIN_PROXY_BASE = '/api/admin';

export async function getBranding(accessToken: string): Promise<TenantBrand> {
  return apiGet(`${ADMIN_PROXY_BASE}/tenant/branding`, accessToken);
}

export async function updateBranding(
  accessToken: string,
  patch: Partial<TenantBrand>,
): Promise<TenantBrand> {
  return apiPatch(`${ADMIN_PROXY_BASE}/tenant/branding`, accessToken, patch);
}

export async function resetBranding(accessToken: string): Promise<TenantBrand> {
  return apiDelete(`${ADMIN_PROXY_BASE}/tenant/branding`, accessToken);
}

/** Sends the logo of a school or the icon of its tabs, and gives its address. */
export async function sendBrandingPicture(
  accessToken: string,
  kind: 'logo' | 'favicon',
  picture: File,
): Promise<string> {
  const path = `${ADMIN_PROXY_BASE}/tenant/branding/upload-url`;
  const { finalUrl } = await sendToStorage<UploadedFile>(accessToken, path, picture, { kind });
  return finalUrl;
}
