import { apiFetch } from './http';

const ADMIN_BASE = '/api/admin';

/** The shared error, under the name the screens of this module know. */
export { ApiError as AdminApiError } from './http';

export async function adminRequest<T>(
  path: string,
  token: string,
  init?: Pick<RequestInit, 'method' | 'body'>,
): Promise<T> {
  return apiFetch<T>(`${ADMIN_BASE}${path}`, token, init);
}
