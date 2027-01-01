import { apiGet, apiPost, apiPatch, apiDelete } from '@/lib/api/http';

export interface StaffUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  role: string;
  createdAt: string;
  deletedAt: string | null;
  /** `false` for somebody who works here and never opens Klasso. */
  hasAccess: boolean;
}

export interface StaffMutationResult extends StaffUser {
  tempPassword?: string;
}

export interface ListStaffResponse {
  items: StaffUser[];
  total: number;
}

export interface StaffCreateInput {
  /** Left out with `hasAccess: false`. */
  email?: string;
  /** For an employee who never opens Klasso. */
  hasAccess?: false;
  firstName: string;
  lastName: string;
}

export interface StaffEditInput {
  firstName?: string;
  lastName?: string;
  /** Changing it ends their sessions: they sign in again with the new one. */
  email?: string;
  /** `null` takes it out. */
  phone?: string | null;
  isActive?: boolean;
}

const TEACHERS = '/api/teachers';
const PARENTS = '/api/parents';

export function listTeachers(token: string): Promise<ListStaffResponse> {
  return apiGet<ListStaffResponse>(TEACHERS, token);
}

export function createTeacher(
  token: string,
  input: StaffCreateInput,
): Promise<StaffMutationResult> {
  return apiPost<StaffMutationResult>(TEACHERS, token, input);
}

export function updateTeacher(
  token: string,
  id: string,
  input: StaffEditInput,
): Promise<StaffUser> {
  return apiPatch<StaffUser>(`${TEACHERS}/${id}`, token, input);
}

export function deleteTeacher(token: string, id: string): Promise<void> {
  return apiDelete(`${TEACHERS}/${id}`, token);
}

export function listParents(token: string): Promise<ListStaffResponse> {
  return apiGet<ListStaffResponse>(PARENTS, token);
}

export function createParent(token: string, input: StaffCreateInput): Promise<StaffMutationResult> {
  return apiPost<StaffMutationResult>(PARENTS, token, input);
}

// ── Staff (T2c V1) ────────────────────────────────────────────────────────────
const STAFF = '/api/users/staff';

export function listStaff(token: string): Promise<ListStaffResponse> {
  return apiGet<ListStaffResponse>(STAFF, token);
}

/** The staff of the school, with those whose account is closed: their `deletedAt` is set. */
export function listStaffAccounts(token: string): Promise<ListStaffResponse> {
  return apiGet<ListStaffResponse>(`${STAFF}?includeInactive=true`, token);
}

export function createStaff(token: string, input: StaffCreateInput): Promise<StaffMutationResult> {
  return apiPost<StaffMutationResult>(STAFF, token, input);
}

export function updateStaff(token: string, id: string, input: StaffEditInput): Promise<StaffUser> {
  return apiPatch<StaffUser>(`${STAFF}/${id}`, token, input);
}

export function deleteStaff(token: string, id: string): Promise<void> {
  return apiDelete(`${STAFF}/${id}`, token);
}
