'use client';

import type { CreateStudentFormValues } from '@/lib/validation/student.schemas';

import { apiDelete, apiGet, apiPatch, apiPost, uploadToStorage } from './http';
import { type FileSending, sendFile } from './imports';

/**
 * V2 — Module Élèves : API client web.
 * Miroir de l'API NestJS (apps/api/src/students/students.controller.ts).
 * Toutes les requêtes passent par le proxy Next.js `/api/students*` qui forward
 * vers `NEXT_PUBLIC_API_URL` (pattern admin-tenants.ts).
 */
const BASE = '/api/students';

/** `ALUMNI`: graduated or left the school. */
export type StudentStatus = 'ACTIVE' | 'ALUMNI';

/** Whom a list shows. `ARCHIVED`: removed from the lists by the direction, who can bring them back. */
export type StudentListStatus = StudentStatus | 'ARCHIVED';

/** Value of `classId` that asks for the pupils without a class. */
export const WITHOUT_CLASS = 'none';

/** What a list shows of a pupil: never the medical notes nor the address. */
export interface StudentSummary {
  id: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  sex: 'M' | 'F';
  /** Copy of the name of the class. */
  classroom: string;
  classId: string | null;
  class: { id: string; name: string; level: string } | null;
  enrollmentDate: string;
  photoUrl: string | null;
  status: StudentStatus;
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

/** What a line of the file would become: a new pupil, one already there, or nothing. */
export type ImportVerdict = 'new' | 'known' | 'error';

export interface ImportedRow {
  /** Line of the file, the headings being line 1. */
  row: number;
  name: string;
  verdict: ImportVerdict;
  messages: string[];
}

export interface BulkImportResponse {
  dryRun: boolean;
  imported: number;
  valid: number;
  known: number;
  errors: { row: number; message: string }[];
  rows: ImportedRow[];
  /** Headings of the file that nothing was read from. */
  ignoredColumns: string[];
}

interface PhotoUploadResponse {
  uploadUrl: string;
  finalUrl: string;
  expiresIn: number;
}

interface ListStudentsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  classId?: string;
  status?: StudentListStatus;
}

export async function listStudents(
  token: string,
  params: ListStudentsParams = {},
): Promise<ListStudentsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.classId) qs.set('classId', params.classId);
  if (params.status) qs.set('status', params.status);
  const q = qs.toString();
  return apiGet(`${BASE}${q ? `?${q}` : ''}`, token);
}

export async function getStudent(token: string, id: string): Promise<StudentFile> {
  return apiGet(`${BASE}/${id}`, token);
}

/** The connected parent's children (with their class). */
export interface MyChild {
  id: string;
  firstName: string;
  lastName: string;
  classId: string | null;
  className: string | null;
  classLevel: string | null;
  photoUrl: string | null;
}

export async function getMyChildren(token: string): Promise<MyChild[]> {
  return apiGet(`${BASE}/my-children`, token);
}

export async function createStudent(
  token: string,
  values: CreateStudentFormValues,
): Promise<StudentFile> {
  return apiPost(BASE, token, withoutBlanks(values));
}

/** What an update may change. `null` empties the field; what is left out stays as it is. */
export type StudentChanges = Partial<{
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  sex: 'M' | 'F';
  enrollmentDate: string;
  siblingsCount: number;
  parentEmail: string;
  /** `null` takes the pupil out of their class. */
  classId: string | null;
  status: StudentStatus;
  nationality: string | null;
  previousSchooling: string | null;
  addressLine: string | null;
  city: string | null;
  postalCode: string | null;
  country: string | null;
  motherTongue: string | null;
  medicalNotes: string | null;
  photoUrl: string | null;
}>;

export async function updateStudent(
  token: string,
  id: string,
  changes: StudentChanges,
): Promise<StudentFile> {
  return apiPatch(`${BASE}/${id}`, token, changes);
}

/** Archives the file: it leaves every list, and the direction can bring it back. */
export async function deleteStudent(token: string, id: string): Promise<void> {
  return apiDelete(`${BASE}/${id}`, token);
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

export async function restoreStudent(token: string, id: string): Promise<RestoredStudent> {
  return apiPost(`${BASE}/${id}/restore`, token);
}

export interface ExportedStudent {
  lastName: string;
  firstName: string;
  classroom: string;
  parentEmail: string;
  dateOfBirth: string;
}

/** What goes into a file of pupils. Asked to the API, which records who took it and for whom. */
export async function exportStudents(
  token: string,
  studentIds: string[],
): Promise<ExportedStudent[]> {
  const { items } = await apiPost<{ items: ExportedStudent[] }>(`${BASE}/export`, token, {
    studentIds,
  });
  return items;
}

export function importStudents(token: string, sending: FileSending): Promise<BulkImportResponse> {
  return sendFile(`${BASE}/bulk-import`, token, sending);
}

/**
 * Sends the photo to the storage and returns its address. The file of the pupil only shows
 * it once `updateStudent` has written that address.
 */
export async function uploadStudentPhoto(token: string, id: string, photo: File): Promise<string> {
  const { uploadUrl, finalUrl } = await apiPost<PhotoUploadResponse>(
    `${BASE}/${id}/photo-upload-url`,
    token,
    { contentType: photo.type },
  );
  await uploadToStorage(uploadUrl, photo);
  return finalUrl;
}

/** A new file only carries what was filled in: the API has its own defaults for the rest. */
function withoutBlanks(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== '' && value !== undefined),
  );
}
