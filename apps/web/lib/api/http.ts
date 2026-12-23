import {
  ApiError,
  INVALID_ANSWER,
  NETWORK_ERROR,
  NO_ANSWER_STATUS,
  UPLOAD_FAILED,
} from './api-error';

/**
 * The only door to `/api/*`: no other client module calls `fetch` (a test
 * enforces it), so that every screen gets the same reading of an answer.
 */

export { ApiError } from './api-error';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

/** A request without headers: this module is the one that sets them. */
type RequestOptions = Omit<RequestInit, 'headers'>;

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
  const text = await res.text();
  const body = parseJson(text);
  if (!res.ok) throw toApiError(res.status, body);
  if (body === undefined) {
    throw new ApiError(res.status, 'The server sent an unreadable answer.', INVALID_ANSWER, text);
  }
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

function toApiError(status: number, body: unknown): ApiError {
  const { code, message } = (body ?? {}) as { code?: unknown; message?: unknown };
  const text = Array.isArray(message) ? message[0] : message;
  return new ApiError(
    status,
    typeof text === 'string' ? text : `Request failed with status ${status}`,
    typeof code === 'string' ? code : undefined,
    body,
  );
}

/** `fetch`, except that getting no answer at all is an `ApiError` too. */
async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new ApiError(NO_ANSWER_STATUS, 'The server cannot be reached.', NETWORK_ERROR);
  }
}

/** Authenticated request; resolves to the raw answer, whatever its status. */
async function sendAs(
  token: string,
  path: string,
  init: RequestOptions,
  headers: Record<string, string> = {},
): Promise<Response> {
  return send(path, { ...init, headers: { ...headers, Authorization: `Bearer ${token}` } });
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
export async function apiPostPublic<T>(path: string, body?: unknown): Promise<T> {
  return apiOk<T>(
    await send(path, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body) }),
  );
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
  return apiOk<T>(await sendAs(token, path, { method: 'POST', body: form }));
}

/** Downloads a file (PDF, spreadsheet template). */
export async function apiBlob(path: string, token: string): Promise<Blob> {
  const res = await sendAs(token, path, {});
  return res.ok ? res.blob() : apiOk<never>(res);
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
  const res = await send(signedUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: file,
  });
  if (!res.ok) throw new ApiError(res.status, 'The file could not be sent.', UPLOAD_FAILED);
}
