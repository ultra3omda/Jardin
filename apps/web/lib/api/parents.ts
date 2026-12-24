import { apiGet, apiPatch } from './http';
import type { StaffUser } from './staff';

export interface ParentAccount extends StaffUser {
  phone: string | null;
}

/** What the direction can correct. `phone: null` empties it. */
export interface ParentChanges {
  firstName?: string;
  lastName?: string;
  /** Changing it ends their sessions: they sign in again with the new one. */
  email?: string;
  phone?: string | null;
  /** `false` closes the account, `true` opens it again. */
  isActive?: boolean;
}

/** The parents of the school, with those whose account is closed: their `deletedAt` is set. */
export function listParentAccounts(
  token: string,
): Promise<{ items: ParentAccount[]; total: number }> {
  return apiGet('/api/parents?includeInactive=true', token);
}

export function updateParent(
  token: string,
  id: string,
  changes: ParentChanges,
): Promise<ParentAccount> {
  return apiPatch(`/api/parents/${id}`, token, changes);
}
