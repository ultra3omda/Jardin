import { ApiError, fetchApi } from './client';

/**
 * V2 — Module Élèves : mobile API client.
 * Miroir réduit de apps/web/lib/api/students.ts. Depuis Lot 1 (mobile gestion),
 * l'admin peut aussi créer / modifier / supprimer un élève depuis le mobile.
 */

/** What a list shows of a pupil: never the medical notes nor the address. */
export interface StudentSummary {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  sex: 'M' | 'F';
  /** Copy of the name of the class; empty for a pupil without one. */
  classroom: string;
  classId: string | null;
  class: { id: string; name: string; level: string } | null;
  enrollmentDate: string;
  photoUrl: string | null;
  /** `ALUMNI`: graduated or left the school. */
  status: 'ACTIVE' | 'ALUMNI';
  /** When the direction archived the file; `null` otherwise. */
  archivedAt: string | null;
  /** Left out for whoever may not read it. */
  parentEmail?: string;
}

/** The file of a pupil. What the reader may not see is left out, not emptied. */
export interface StudentFile extends StudentSummary {
  tenantId: string;
  nationality: string | null;
  siblingsCount: number;
  motherTongue: string | null;
  previousSchooling?: string | null;
  addressLine?: string | null;
  city?: string | null;
  postalCode?: string | null;
  country?: string | null;
  medicalNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListStudentsResponse {
  items: StudentSummary[];
  total: number;
  page: number;
  pageSize: number;
}

/** Champs acceptés par POST /students (sous-ensemble suffisant pour le mobile). */
export interface CreateStudentInput {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  sex: 'M' | 'F';
  classId?: string;
  parentEmail: string;
  parentRelationType?: 'MOTHER' | 'FATHER' | 'LEGAL_GUARDIAN' | 'OTHER';
  enrollmentDate?: string;
  nationality?: string;
  motherTongue?: string;
  siblingsCount?: number;
  addressLine?: string;
  city?: string;
  medicalNotes?: string;
}

/** Champs acceptés par PATCH /students/:id : ceux qui changent, `null` pour en vider un. */
export interface UpdateStudentInput {
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  sex?: 'M' | 'F';
  classId?: string | null;
  enrollmentDate?: string;
  siblingsCount?: number;
  addressLine?: string | null;
  city?: string | null;
  medicalNotes?: string | null;
}

const authed = fetchApi;

interface ListStudentsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  classId?: string;
  /** Current pupils by default. `ARCHIVED`: those the direction archived, for it alone. */
  status?: StudentSummary['status'] | 'ARCHIVED';
}

export function listStudents(params: ListStudentsParams = {}): Promise<ListStudentsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.classId) qs.set('classId', params.classId);
  if (params.status) qs.set('status', params.status);
  const q = qs.toString();
  return authed(`/api/students${q ? `?${q}` : ''}`);
}

export function getStudent(id: string): Promise<StudentFile> {
  return authed(`/api/students/${id}`);
}

/** A field left empty is not sent for a new pupil: the API gives it its default. */
function stripEmpty<T extends object>(o: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === '' || v === undefined || v === null) continue;
    out[k] = v;
  }
  return out as Partial<T>;
}

export function createStudent(input: CreateStudentInput): Promise<StudentFile> {
  return authed('/api/students', { method: 'POST', body: JSON.stringify(stripEmpty(input)) });
}

/** Sent as it is: a `null` that was dropped would keep what the school has erased. */
export function updateStudent(id: string, changes: UpdateStudentInput): Promise<StudentFile> {
  return authed(`/api/students/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });
}

/** What a pupil still owes: what is due already, and the instalments to come. */
export interface OpenBalance {
  due: number;
  upcoming: number;
}

/** What becomes of the instalments to come of a pupil who leaves. */
export type OpenBalanceChoice = 'cancel' | 'keep';

/**
 * Archives the pupil: out of every list, nothing erased. The school keeps a pupil who still owes
 * something until it is told what becomes of it: see `openBalanceIn`.
 */
export function deleteStudent(id: string, openBalance?: OpenBalanceChoice): Promise<void> {
  const choice = openBalance ? `?openBalance=${openBalance}` : '';
  return authed(`/api/students/${id}${choice}`, { method: 'DELETE' });
}

/** The debt that kept a pupil in the school; `null` when the archiving failed for another reason. */
export function openBalanceIn(error: Error | null): OpenBalance | null {
  if (!(error instanceof ApiError) || error.code !== 'STUDENT_HAS_OPEN_BALANCE') return null;
  const { due, upcoming } = error.details ?? {};
  return typeof due === 'number' && typeof upcoming === 'number' ? { due, upcoming } : null;
}

/** The instalments that the archiving had cancelled, and that a pupil who is back owes again. */
export interface OwedAgain {
  count: number;
  amount: number;
  /** How many have fallen due in between. */
  late: number;
}

export interface RestoredStudent extends StudentFile {
  owedAgain: OwedAgain | null;
}

/** Brings an archived pupil back, with their class, their parents, their marks and their fees. */
export function restoreStudent(id: string): Promise<RestoredStudent> {
  return authed(`/api/students/${id}/restore`, { method: 'POST' });
}
