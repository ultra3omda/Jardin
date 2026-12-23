import { fetchApi } from './client';
import { deleteTenantSlug, getRefreshToken } from '@/lib/auth/secure-storage';
import { endSession, openSession, revokeRefreshToken } from '@/lib/auth/session';
import type { AuthSessionResponse } from '@/lib/auth/types';
import { reportError } from '@/lib/log';
import { deletePushTokenFromServer } from '@/lib/notifications/push';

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
  await atMost(LOGOUT_STEP_LIMIT_MS, deletePushTokenFromServer());
  // Read afterwards: that call may have renewed the session, hence changed the token.
  const refreshToken = await getRefreshToken();
  if (refreshToken) await revokeRefreshToken(refreshToken, LOGOUT_STEP_LIMIT_MS);
}

/** Waits for the work, but no longer than the limit. */
function atMost(limitMs: number, work: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, limitMs);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

/** Changes the password, then returns to the login: the API has just revoked every session. */
export async function changePassword(input: ChangePasswordInput): Promise<void> {
  await fetchApi('/api/users/me/password', { method: 'POST', body: JSON.stringify(input) });
  await endSession('password-changed');
}
