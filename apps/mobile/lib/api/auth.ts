import { fetchApi } from './client';
import { deleteTenantSlug, getRefreshToken } from '@/lib/auth/secure-storage';
import { endSession, openSession, revokeRefreshToken } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/store';
import type { AuthSessionResponse, Locale, MeResponse } from '@/lib/auth/types';
import { reportError } from '@/lib/log';
import { deletePushTokenFromServer, giveUpPushes } from '@/lib/notifications/push';

/** What a logout grants to each of its two steps on the server: the user is waiting. */
const LOGOUT_STEP_LIMIT_MS = 3_000;

export interface LoginInput {
  email: string;
  password: string;
  tenantSlug?: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export async function login(input: LoginInput): Promise<AuthSessionResponse> {
  const session = await fetchApi<AuthSessionResponse>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    false,
  );
  await openSession(session);
  return session;
}

/**
 * Asks for the e-mail that leads to a new password. The API answers the same whether the address
 * has an account or not; with the code of a school, only the account of that school gets it.
 */
export async function requestPasswordLink(email: string, tenantSlug?: string | null): Promise<void> {
  await fetchApi(
    '/api/auth/password/forgot',
    { method: 'POST', body: JSON.stringify({ email, ...(tenantSlug ? { tenantSlug } : {}) }) },
    false,
  );
}

/**
 * Logs out of the API, then of this device. The server part is best effort: a
 * phone without network is emptied all the same.
 */
export async function logout(): Promise<void> {
  await closeOnServer().catch((error: unknown) => reportError('logout', error));
  await endSession('logout');
  await deleteTenantSlug();
}

async function closeOnServer(): Promise<void> {
  // First, while the session is open: this call is authenticated.
  const isGone = await atMost(LOGOUT_STEP_LIMIT_MS, deletePushTokenFromServer());
  // Nobody waits for it: what does not work now is tried again on the sign-in page.
  if (!isGone) void giveUpPushes().catch((error: unknown) => reportError('pushes', error));
  // Read afterwards: that call may have renewed the session, hence changed the token.
  const refreshToken = await getRefreshToken();
  if (refreshToken) await revokeRefreshToken(refreshToken, LOGOUT_STEP_LIMIT_MS);
}

/** Waits for the work, but no longer than the limit: past it, there is no answer. */
function atMost<T>(limitMs: number, work: Promise<T>): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), limitMs);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

/** Changes the password, then returns to the login: the API has just revoked every session. */
export async function changePassword(input: ChangePasswordInput): Promise<void> {
  await fetchApi('/api/users/me/password', { method: 'POST', body: JSON.stringify(input) });
  await endSession('password-changed');
}

/** Puts an end to the account, then leaves this device as a logout does. */
export async function closeAccount(currentPassword: string): Promise<void> {
  await fetchApi('/api/users/me/delete', {
    method: 'POST',
    body: JSON.stringify({ currentPassword }),
  });
  await endSession('account-deleted');
  await deleteTenantSlug();
}

/** The language of the e-mails and notifications somebody receives. */
export async function saveAccountLanguage(locale: Locale): Promise<void> {
  const { user } = await fetchApi<MeResponse>('/api/users/me', {
    method: 'PATCH',
    body: JSON.stringify({ locale }),
  });
  useAuthStore.getState().patchUser({ locale: user.locale });
}
