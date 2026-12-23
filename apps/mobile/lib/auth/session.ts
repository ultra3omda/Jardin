/**
 * Life of the session on this device: opened by a login, renewed with the
 * stored refresh token, closed by the user or by a refusal of the API.
 */
import { ApiError, fetchApi, setSessionRenewer, type Renewal } from '@/lib/api/client';
import { reportError } from '@/lib/log';
import { deleteRefreshToken, getRefreshToken, saveRefreshToken } from './secure-storage';
import { useAuthStore, type SessionEndReason } from './store';
import type { AuthSessionResponse } from './types';

/**
 * Each renewal replaces the refresh token. If the answer is lost on the way, the
 * API still accepts the previous token for 30 seconds; later it takes it for a
 * stolen one and closes every session of the user. Hence a short time limit and
 * automatic retries that all start within that window.
 */
const RENEWAL_TIMEOUT_MS = 8_000;
const RESTORE_DELAYS_MS: readonly number[] = [0, 1_500, 4_000];

/** The API judged the token itself: malformed, unknown, expired or revoked. */
const REFUSED_STATUSES: readonly number[] = [400, 401, 403];

type Exchange =
  | { status: 'granted'; session: AuthSessionResponse }
  | { status: 'refused' }
  | { status: 'unreachable'; httpStatus: number };

/** Changes each time a session is opened or closed, so that a late answer is recognised. */
let generation = 0;

let pendingRenewal: Promise<Renewal> | null = null;
let pendingRestore: Promise<void> | null = null;

/** Opens the session granted by a login, a demo login or a renewal. */
export async function openSession(session: AuthSessionResponse): Promise<void> {
  generation += 1;
  const opened = generation;
  await saveRefreshToken(session.refreshToken);
  if (generation !== opened) {
    // Closed while the token was being written: do not leave it on the device.
    if ((await getRefreshToken()) === session.refreshToken) await deleteRefreshToken();
    return;
  }
  useAuthStore.getState().setSession(session);
}

/** Closes the session on this device: stored token, API client, caches and stores. */
export async function endSession(reason: SessionEndReason | null): Promise<void> {
  generation += 1;
  useAuthStore.getState().clear(reason);
  await deleteRefreshToken();
}

/** Asks the API to forget a refresh token. Best effort: it expires by itself anyway. */
export async function revokeRefreshToken(refreshToken: string, timeoutMs?: number): Promise<void> {
  try {
    await fetchApi(
      '/api/auth/logout',
      { method: 'POST', body: JSON.stringify({ refreshToken }), timeoutMs },
      false,
    );
  } catch {
    // Offline: nothing more can be done from this device.
  }
}

/**
 * Renews the session with the stored refresh token. Calls made at the same time
 * share one request, because the token can be used only once. Never rejects.
 */
export function renewSession(): Promise<Renewal> {
  pendingRenewal ??= requestRenewal()
    .catch((error: unknown): Renewal => {
      // Secure storage can be unreadable for a while (phone still locked): keep the session.
      reportError('session renewal', error);
      return { status: 'unreachable', httpStatus: 0 };
    })
    .finally(() => {
      pendingRenewal = null;
    });
  return pendingRenewal;
}

setSessionRenewer(renewSession);

/**
 * Finds out, when the app starts, whether someone is logged in on this device.
 * The answer is in the auth store; `isUnreachable` means "yes, but offline".
 */
export function restoreSession(delaysMs: readonly number[] = RESTORE_DELAYS_MS): Promise<void> {
  pendingRestore ??= attemptRestore(delaysMs).finally(() => {
    pendingRestore = null;
  });
  return pendingRestore;
}

async function attemptRestore(delaysMs: readonly number[]): Promise<void> {
  for (const delayMs of delaysMs) {
    if (delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    const { status } = await renewSession();
    if (status !== 'unreachable') return;
  }
  useAuthStore.setState({ isUnreachable: true });
}

async function exchange(refreshToken: string): Promise<Exchange> {
  try {
    const session = await fetchApi<AuthSessionResponse>(
      '/api/auth/refresh',
      {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
        timeoutMs: RENEWAL_TIMEOUT_MS,
      },
      false,
    );
    return { status: 'granted', session };
  } catch (error) {
    const httpStatus = error instanceof ApiError ? error.status : 0;
    return REFUSED_STATUSES.includes(httpStatus)
      ? { status: 'refused' }
      : { status: 'unreachable', httpStatus };
  }
}

async function requestRenewal(): Promise<Renewal> {
  const startedIn = generation;
  // Read at the last moment: on the web, another tab may have replaced it.
  const refreshToken = await getRefreshToken();
  const answer: Exchange = refreshToken ? await exchange(refreshToken) : { status: 'refused' };

  if (answer.status === 'unreachable') return answer;

  if (generation !== startedIn) {
    // Logged out while the answer was travelling: the token it brings must not live on.
    if (answer.status === 'granted') void revokeRefreshToken(answer.session.refreshToken);
    return { status: 'ended' };
  }

  if (answer.status === 'granted') {
    await openSession(answer.session);
    return { status: 'renewed' };
  }

  const storedNow = await getRefreshToken();
  if (storedNow && storedNow !== refreshToken) return requestRenewal();
  const hadSession = refreshToken !== null || useAuthStore.getState().user !== null;
  await endSession(hadSession ? 'expired' : null);
  return { status: 'ended' };
}
