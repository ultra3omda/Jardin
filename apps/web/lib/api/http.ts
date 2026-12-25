import { refusalCode } from '@ecole-saas/shared';

import { renewSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { INVALID_ANSWER, NETWORK_ERROR, NO_ANSWER_STATUS, UPLOAD_FAILED } from './api-error';
import { apiFailure } from './error-message';

/**
 * The only door to `/api/*`: no other client module calls `fetch` (a test
 * enforces it), so that every screen gets the same reading of an answer.
 */

export { ApiError } from './api-error';

const JSON_HEADERS = { 'Content-Type': 'application/json' };
const UNAUTHORIZED = 401;

/** Left without an answer this long, a request is given up: a window waits for it to close. */
export const ANSWER_TIMEOUT_MS = 60_000;
/** A photo or a workbook takes its time on a slow network, and so does a long work of the server. */
export const FILE_TIMEOUT_MS = 300_000;
/** The slowest network on which a film may still leave: 256 kbit/s. */
const SLOWEST_BYTES_PER_MS = 32;

/** A request without headers: this module is the one that sets them. */
interface RequestOptions extends Omit<RequestInit, 'headers'> {
  /** How long to wait for the answer, for a work that is known to be long. */
  patience?: number;
}

export function authHeaders(token: string): Record<string, string> {
  return { ...JSON_HEADERS, Authorization: `Bearer ${token}` };
}

/**
 * Reads an answer of the API.
 *
 * No body means `null` whatever the status: the API answers 200 with an empty
 * body when it has nothing to return (no open till, no report yet, a deletion).
 * `null` and not `undefined`, which TanStack Query takes for a failed query.
 */
export async function apiOk<T>(res: Response): Promise<T> {
  const text = await fromNetwork(() => res.text());
  const body = parseJson(text);
  if (!res.ok) throw apiFailure(res.status, refusalCode(body), body);
  if (body === undefined) throw apiFailure(res.status, INVALID_ANSWER, text);
  return body as T;
}

/** The parsed body, `null` when it is empty, `undefined` when it is not JSON. */
function parseJson(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** The real `fetch`, while `coverDirectRequests` stands in front of it. */
let browserFetch: typeof fetch | null = null;

/** Getting no answer at all, or only its beginning, is an `ApiError` too. */
async function fromNetwork<T>(ask: () => Promise<T>): Promise<T> {
  try {
    return await ask();
  } catch {
    throw apiFailure(NO_ANSWER_STATUS, NETWORK_ERROR);
  }
}

/** `fetch`, except that it does not wait for ever. */
function send(url: string, init: RequestInit, patience = ANSWER_TIMEOUT_MS): Promise<Response> {
  const limit = new AbortController();
  // Left running once the answer begins, for one that never ends.
  setTimeout(() => limit.abort(), patience);
  return fromNetwork(() => (browserFetch ?? fetch)(url, { ...init, signal: limit.signal }));
}

/** Authenticated request; resolves to the raw answer, whatever its status. */
async function sendAs(
  token: string,
  path: string,
  { patience, ...init }: RequestOptions,
  headers: Record<string, string> = {},
): Promise<Response> {
  return withCurrentToken(token, (current) =>
    send(path, { ...init, headers: { ...headers, Authorization: `Bearer ${current}` } }, patience),
  );
}

/**
 * Sends a request with the current token of the session, which may be newer
 * than the one a page was given. If the API refuses it, renews the session and
 * sends the request once more: a refused request was not processed, so this is
 * safe for writes too. A second refusal goes back to the caller.
 */
async function withCurrentToken(
  given: string,
  request: (token: string) => Promise<Response>,
): Promise<Response> {
  const token = useAuthStore.getState().currentToken ?? given;
  const answer = await request(token);
  if (!(await isTokenRefused(answer))) return answer;

  const { currentToken } = useAuthStore.getState();
  if (!currentToken) return answer; // signed out meanwhile
  return request(currentToken === token ? await renewSession() : currentToken);
}

/** A 401 with a code is about the request itself, such as a wrong current password. */
async function isTokenRefused(answer: Response): Promise<boolean> {
  return answer.status === UNAUTHORIZED && !refusalCode(parseJson(await answer.clone().text()));
}

/** Authenticated JSON request. */
export async function apiFetch<T>(
  path: string,
  token: string,
  init: RequestOptions = {},
): Promise<T> {
  return apiOk<T>(await sendAs(token, path, init, JSON_HEADERS));
}

export async function apiGet<T>(path: string, token: string): Promise<T> {
  return apiFetch<T>(path, token);
}

export async function apiPost<T>(path: string, token: string, body?: unknown): Promise<T> {
  return apiFetch<T>(path, token, { method: 'POST', body: JSON.stringify(body) });
}

/** POST made without an access token: sign-in, password recovery, session renewal. */
export async function apiPostPublic<T>(
  path: string,
  body?: unknown,
  options?: Pick<RequestInit, 'keepalive'>,
): Promise<T> {
  const init = { ...options, method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) };
  return apiOk<T>(await send(path, init));
}

export async function apiPatch<T>(path: string, token: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, token, { method: 'PATCH', body: JSON.stringify(body) });
}

export async function apiPut<T>(path: string, token: string, body: unknown): Promise<T> {
  return apiFetch<T>(path, token, { method: 'PUT', body: JSON.stringify(body) });
}

export async function apiDelete<T = void>(path: string, token: string): Promise<T> {
  return apiFetch<T>(path, token, { method: 'DELETE' });
}

/** Sends a form with files. The browser sets the content type, with its boundary. */
export async function apiUpload<T>(path: string, token: string, form: FormData): Promise<T> {
  const init = { method: 'POST', body: form, patience: FILE_TIMEOUT_MS };
  return apiOk<T>(await sendAs(token, path, init));
}

/** Downloads a file (PDF, spreadsheet template). */
export async function apiBlob(path: string, token: string): Promise<Blob> {
  const res = await sendAs(token, path, { patience: FILE_TIMEOUT_MS });
  return res.ok ? fromNetwork(() => res.blob()) : apiOk<never>(res);
}

/** Where a file goes. The API says beside how to name it afterwards. */
interface StoragePlace {
  uploadUrl: string;
}

export interface UploadedFile extends StoragePlace {
  /** The address to save with the record. */
  finalUrl: string;
}

/**
 * Sends a file to the object storage, by a link that the API gives for it. The link takes the
 * type and the weight that are announced, and nothing else: a photo is redrawn before, not after.
 */
export async function sendToStorage<Place extends StoragePlace>(
  token: string,
  path: string,
  file: File,
  details: { contentType?: string; fileName?: string; kind?: string } = {},
): Promise<Place> {
  const announced = { contentType: file.type, ...details, size: file.size };
  const place = await apiPost<Place>(path, token, announced);
  await uploadToStorage(place.uploadUrl, file, announced.contentType);
  return place;
}

/**
 * Puts a file at a signed address of the object storage. This goes to another
 * host: neither our token nor our error format apply there.
 */
export async function uploadToStorage(
  signedUrl: string,
  file: File,
  contentType: string = file.type || 'application/octet-stream',
): Promise<void> {
  const init = { method: 'PUT', headers: { 'Content-Type': contentType }, body: file };
  const patience = FILE_TIMEOUT_MS + Math.round(file.size / SLOWEST_BYTES_PER_MS);
  const res = await send(signedUrl, init, patience);
  if (!res.ok) throw apiFailure(res.status, UPLOAD_FAILED);
}

/**
 * For the screens that still call `fetch` with the token they were given (their
 * list is in client-modules.test.ts): their requests get the current token and
 * the second try too. Returns how to undo it. To delete with the last of them.
 */
export function coverDirectRequests(): () => void {
  const realFetch = window.fetch;
  browserFetch = realFetch;
  window.fetch = async (input, init) => {
    const headers = new Headers(init?.headers);
    const token = /^Bearer (.+)$/.exec(headers.get('Authorization') ?? '')?.[1];
    if (!token || !String(input).startsWith('/api/')) return realFetch(input, init);
    return withCurrentToken(token, (current) => {
      headers.set('Authorization', `Bearer ${current}`);
      return realFetch(input, { ...init, headers });
    });
  };
  return () => {
    window.fetch = realFetch;
    browserFetch = null;
  };
}
