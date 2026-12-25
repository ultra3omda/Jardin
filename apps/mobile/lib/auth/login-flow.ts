import { ApiError, NETWORK_ERROR_CODE } from '../api/client';

/**
 * API error code returned by POST /api/auth/login when the submitted email
 * matches users in more than one tenant. The response body also carries
 * `availableTenantSlugs` so the client can let the user pick an establishment.
 * Keep in sync with apps/api/src/auth/login/credentials.service.ts.
 */
export const TENANT_SLUG_REQUIRED = 'TENANT_SLUG_REQUIRED';

/** Why nobody was logged in; the screen explains each one (`auth.failures.*`). */
export type LoginFailure =
  | 'invalidCredentials'
  | 'locked'
  | 'emailNotVerified'
  | 'givenPasswordExpired'
  | 'tooManyTries'
  | 'offline'
  | 'unavailable'
  | 'demoUnavailable';

export type LoginErrorResult =
  | { type: 'tenant-required'; slugs: string[] }
  | { type: 'failed'; reason: LoginFailure };

const REASON_OF_CODE: Readonly<Record<string, LoginFailure>> = {
  ACCOUNT_TEMPORARILY_LOCKED: 'locked',
  EMAIL_NOT_VERIFIED: 'emailNotVerified',
  GIVEN_PASSWORD_EXPIRED: 'givenPasswordExpired',
  [NETWORK_ERROR_CODE]: 'offline',
};

const REASON_OF_STATUS: Readonly<Record<number, LoginFailure>> = {
  // What was typed is not even an email address.
  400: 'invalidCredentials',
  401: 'invalidCredentials',
  429: 'tooManyTries',
};

function reasonOf(err: unknown): LoginFailure {
  if (!(err instanceof ApiError)) return 'unavailable';
  return REASON_OF_CODE[err.code ?? ''] ?? REASON_OF_STATUS[err.status] ?? 'unavailable';
}

/**
 * Maps a failed login() call to the next UI action: let the person choose their
 * establishment when the address is used in several, or tell them why it failed.
 */
export function interpretLoginError(err: unknown): LoginErrorResult {
  if (err instanceof ApiError && err.code === TENANT_SLUG_REQUIRED) {
    const raw = err.details?.availableTenantSlugs;
    const slugs = Array.isArray(raw) ? raw.filter((s): s is string => typeof s === 'string') : [];
    return { type: 'tenant-required', slugs };
  }
  return { type: 'failed', reason: reasonOf(err) };
}

/** Same for a demonstration account: the person has typed nothing that could be wrong. */
export function interpretDemoError(err: unknown): LoginFailure {
  const reason = reasonOf(err);
  return reason === 'offline' || reason === 'tooManyTries' ? reason : 'demoUnavailable';
}
