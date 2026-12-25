import { apiGet } from './http';
import type { ListStaffResponse } from './staff';

/** The teachers of the school, with those whose account is closed: their `deletedAt` is set. */
export function listTeacherAccounts(token: string): Promise<ListStaffResponse> {
  return apiGet('/api/teachers?includeInactive=true', token);
}
