import { defaultLocale, locales } from '@/i18n';
import {
  ApiError,
  NETWORK_ERROR,
  NO_ANSWER_STATUS,
  NO_SESSION,
  SESSION_EXPIRED,
} from '@/lib/api/api-error';
import { logout, refresh } from '@/lib/api/client';
import { apiFailure } from '@/lib/api/error-message';
import { detectLocale, stripLocalePrefix } from '@/lib/i18n/locale-path';

import { loginPath, type LoginNotice } from './login-redirect';
import { hardNavigate } from './navigation';
import { forgetSignOut, noteSignOut } from './pending-sign-out';
import type { AuthSessionResponse } from './types';
import { useAuthStore } from './use-auth-store';

// This module and lib/api/http.ts import each other: a request may need a new
// token, and getting one is a request. Neither uses the other while loading.

const UNAUTHORIZED = 401;
const FORBIDDEN = 403;

/** Long enough for a slow network, short enough not to look frozen. */
const RENEWAL_TIMEOUT = 15_000;

let renewal: Promise<string> | null = null;

/**
 * Gets a new access token and hands it to the whole app. Callers of the same
 * moment share one request: the server allows few of them, and each one uses up
 * the refresh token left by the previous one.
 *
 * Rejects with an `ApiError`:
 * - `isSessionOver(error)`: the server refused. The session is closed and the
 *   login page is loading, there is nothing left to do;
 * - otherwise (network, 429, 5xx) it is temporary: the session is kept and the
 *   call can be made again.
 */
export function renewSession(): Promise<string> {
  renewal ??= withinTime(requestRenewal()).finally(() => {
    renewal = null;
  });
  return renewal;
}

export function isSessionOver(error: unknown): boolean {
  return error instanceof ApiError && error.code === SESSION_EXPIRED;
}

/**
 * Signs out: on the server, in the memory of the tab, then to the login page,
 * which says why when there is a `message`. The only way out of the back-office.
 */
export function endSession(message?: LoginNotice): Promise<void> {
  return signOutTo(loginPath(currentLocale(), { message }));
}

/**
 * Signs out, then opens another address than the login page.
 *
 * When the server cannot be told, the person stays signed in on this device:
 * the page says so instead of leaving, and the sign-out is finished later.
 */
export async function signOutTo(path: string): Promise<void> {
  useAuthStore.getState().clear();
  noteSignOut();
  // The answer to a renewal under way would put the cookie back.
  await renewal?.catch(() => undefined);
  try {
    await logout();
  } catch (error) {
    useAuthStore.setState({ signOutFailure: error });
    return;
  }
  forgetSignOut();
  leaveFor(path);
}

/** Loads the page afresh, for whoever is signed in on this device by now. */
export function openAgain(): void {
  leaveFor(window.location.pathname + window.location.search);
}

async function requestRenewal(): Promise<string> {
  const { currentToken, user, setRenewedSession } = useAuthStore.getState();
  const isOutdated = () => useAuthStore.getState().currentToken !== currentToken;

  let session: AuthSessionResponse;
  try {
    session = await refresh();
  } catch (error) {
    if (!isRefusal(error) || isOutdated()) throw error;
    const message = currentToken || error.code !== NO_SESSION ? 'session-expired' : undefined;
    leaveFor(loginPath(currentLocale(), { message, next: currentPage() }));
    throw apiFailure(UNAUTHORIZED, SESSION_EXPIRED);
  }

  if (isOutdated()) throw apiFailure(UNAUTHORIZED, SESSION_EXPIRED);
  if (user && user.id !== session.user.id) {
    // Another account signed in from another tab: the cookie is theirs now, and
    // what this page was sending must not go out in their name.
    leaveFor(`/${currentLocale()}/dashboard`);
    throw apiFailure(UNAUTHORIZED, SESSION_EXPIRED);
  }
  setRenewedSession(session);
  return session.accessToken;
}

function isRefusal(error: unknown): error is ApiError {
  return error instanceof ApiError && [UNAUTHORIZED, FORBIDDEN].includes(error.status);
}

/**
 * Stops waiting after a while, without cancelling: the server may have issued a
 * new refresh token already, and the browser must receive it.
 */
function withinTime<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(apiFailure(NO_ANSWER_STATUS, NETWORK_ERROR)),
      RENEWAL_TIMEOUT,
    );
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/** Both at once: a page left without a session would show an endless loader. */
function leaveFor(path: string): void {
  useAuthStore.getState().clear();
  hardNavigate(path);
}

function currentLocale(): string {
  return detectLocale(window.location.pathname, locales, defaultLocale);
}

function currentPage(): string {
  return stripLocalePrefix(window.location.pathname, locales) + window.location.search;
}
