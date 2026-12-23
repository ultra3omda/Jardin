/**
 * The only door to the Klasso API (see __tests__/single-door.test.ts).
 *
 * An access token lives 15 minutes. When the API refuses it, the client asks
 * lib/auth/session.ts to renew the session, then replays the call once: screens
 * never have to deal with expiry.
 */
import { readAccessToken } from '@/lib/auth/access-token';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

/** Enough for a slow 3G answer, without leaving a screen waiting forever. */
const REQUEST_TIMEOUT_MS = 30_000;

/** `ApiError.code` when no usable answer came back: no network, timeout, captive portal. */
export const NETWORK_ERROR_CODE = 'NETWORK_ERROR';

/** 401 answers that judge what the user has typed, not their session. */
const CREDENTIAL_ERROR_CODES: readonly string[] = ['CURRENT_PASSWORD_INVALID'];

export class ApiError extends Error {
  constructor(
    /** HTTP status, or 0 when the API could not be reached. */
    public readonly status: number,
    message: string,
    /** Machine-readable error code from the API (e.g. TENANT_SLUG_REQUIRED). */
    public readonly code?: string,
    /** Raw error body — carries extra fields like availableTenantSlugs. */
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function isNetworkError(error: unknown): boolean {
  return error instanceof ApiError && error.code === NETWORK_ERROR_CODE;
}

export type ApiRequestInit = Omit<RequestInit, 'signal'> & {
  /** Overrides the default limit, e.g. for a file upload. */
  timeoutMs?: number;
};

export type Renewal =
  | { status: 'renewed' }
  /** The API refused: the session is closed on this device. */
  | { status: 'ended' }
  /** No usable answer: the session is kept and can be renewed later. */
  | { status: 'unreachable'; httpStatus: number };

interface AccessToken {
  value: string;
  userId: string | null;
  lifetimeMs: number;
  /** By this device's clock, counted from the moment the token was received. */
  expiresAt: number;
}

type BodyReader<T> = (response: Response) => Promise<T>;

/** Kept in memory only, never persisted. */
let accessToken: AccessToken | null = null;

/** Injected by lib/auth/session.ts, which itself depends on this module. */
let renewSession: () => Promise<Renewal> = async () => ({ status: 'ended' });

export function setSessionRenewer(renewer: () => Promise<Renewal>): void {
  renewSession = renewer;
}

export function setAccessToken(value: string | null): void {
  if (!value) {
    accessToken = null;
    return;
  }
  const { userId, lifetimeMs } = readAccessToken(value);
  const lifetime = lifetimeMs ?? Infinity;
  accessToken = { value, userId, lifetimeMs: lifetime, expiresAt: Date.now() + lifetime };
}

/** How long the current access token lives, and how much of it is left; null without a session. */
export function accessTokenLife(): { lifetimeMs: number; remainingMs: number } | null {
  if (!accessToken) return null;
  return {
    lifetimeMs: accessToken.lifetimeMs,
    remainingMs: accessToken.expiresAt - Date.now(),
  };
}

function networkError(httpStatus = 0): ApiError {
  return new ApiError(
    httpStatus,
    'Connexion au serveur impossible. Vérifiez votre réseau, puis réessayez.',
    NETWORK_ERROR_CODE,
  );
}

async function errorFrom(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => null)) as {
    message?: string | string[];
    code?: string;
    [key: string]: unknown;
  } | null;
  const message = Array.isArray(body?.message) ? body.message.join('. ') : body?.message;
  return new ApiError(
    response.status,
    message ?? 'Le serveur ne répond pas correctement. Réessayez dans quelques instants.',
    body?.code,
    body ?? {},
  );
}

/** An endpoint that answers `null` sends no body at all: that is a value, not a parse error. */
async function readJson(response: Response): Promise<unknown> {
  const body = await response.text();
  return body === '' ? null : (JSON.parse(body) as unknown);
}

async function send<T>(
  path: string,
  { timeoutMs = REQUEST_TIMEOUT_MS, headers, ...options }: ApiRequestInit,
  token: string | null,
  read: BodyReader<T>,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        // A form upload announces its own type, with its boundary.
        ...(typeof options.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
        ...(headers as Record<string, string> | undefined),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      signal: controller.signal,
    });
    if (!response.ok) throw await errorFrom(response);
    return await read(response);
  } catch (error) {
    throw error instanceof ApiError ? error : networkError();
  } finally {
    clearTimeout(timer);
  }
}

function isTokenRefused(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.status === 401 &&
    !CREDENTIAL_ERROR_CODES.includes(error.code ?? '')
  );
}

/** The token to replay a call with; throws when that person has no session any more. */
async function renewedToken(refused: AccessToken | null): Promise<string> {
  // Another call may have renewed the session while this one was travelling.
  if (accessToken === refused) {
    const renewal = await renewSession();
    if (renewal.status === 'unreachable') throw networkError(renewal.httpStatus);
  }
  // Someone else may have logged in meanwhile: never act in their name.
  const isSamePerson = !refused || accessToken?.userId === refused.userId;
  if (!accessToken || !isSamePerson) {
    throw new ApiError(401, 'Votre session a expiré. Reconnectez-vous.', 'SESSION_ENDED');
  }
  return accessToken.value;
}

async function sendAuthenticated<T>(
  path: string,
  init: ApiRequestInit,
  read: BodyReader<T>,
): Promise<T> {
  const sender = accessToken;
  const hasExpired = sender !== null && sender.expiresAt <= Date.now();
  if (!hasExpired) {
    try {
      return await send(path, init, sender?.value ?? null, read);
    } catch (error) {
      if (!isTokenRefused(error)) throw error;
    }
  }
  return send(path, init, await renewedToken(sender), read);
}

/**
 * Calls the API and returns its JSON answer, or null when the answer is empty.
 * Every failure is an ApiError. Pass `withAuth = false` for the public auth
 * routes: they carry no token and never trigger a renewal.
 */
export async function fetchApi<T>(
  path: string,
  options: ApiRequestInit = {},
  withAuth = true,
): Promise<T> {
  const answer = withAuth
    ? await sendAuthenticated(path, options, readJson)
    : await send(path, options, null, readJson);
  return answer as T;
}

/** Same as fetchApi for a file (PDF report cards, activity reports). */
export function fetchApiBlob(path: string, options: ApiRequestInit = {}): Promise<Blob> {
  return sendAuthenticated(path, options, (response) => response.blob());
}
