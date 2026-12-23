'use client';

import type {
  CreateStudentFormValues,
  UpdateStudentFormValues,
} from '@/lib/validation/student.schemas';

import { apiDelete, apiGet, apiPatch, apiPost, apiUpload } from './http';

/**
 * V2 — Module Élèves : API client web.
 * Miroir de l'API NestJS (apps/api/src/students/students.controller.ts).
 * Toutes les requêtes passent par le proxy Next.js `/api/students*` qui forward
 * vers `NEXT_PUBLIC_API_URL` (pattern admin-tenants.ts).
 */
const BASE = '/api/students';

export interface StudentSummary {
  id: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  sex: 'M' | 'F';
  nationality: string | null;
  classroom: string;
  classId: string | null;
  class: { id: string; name: string; level: string } | null;
  enrollmentDate: string;
  previousSchooling: string | null;
  parentEmail: string;
  siblingsCount: number;
  addressLine: string | null;
  city: string | null;
  postalCode: string | null;
  country: string | null;
  motherTongue: string | null;
  medicalNotes: string | null;
  photoUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListStudentsResponse {
  items: StudentSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface BulkImportResponse {
  imported: number;
  valid: number;
  errors: { row: number; message: string }[];
  dryRun: boolean;
}

export interface PhotoUploadResponse {
  uploadUrl: string;
  finalUrl: string;
  expiresIn: number;
}

/** The shared error, under the name the screens of this module know. */
export { ApiError as StudentsApiError } from './http';

export async function listStudents(
  token: string,
  params: { page?: number; pageSize?: number; search?: string; classId?: string } = {},
): Promise<ListStudentsResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.pageSize) qs.set('pageSize', String(params.pageSize));
  if (params.search) qs.set('search', params.search);
  if (params.classId) qs.set('classId', params.classId);
  const q = qs.toString();
  return apiGet(`${BASE}${q ? `?${q}` : ''}`, token);
}

export async function getStudent(token: string, id: string): Promise<StudentSummary> {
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
): Promise<StudentSummary> {
  return apiPost(BASE, token, stripEmpty(values));
}

export async function updateStudent(
  token: string,
  id: string,
  values: UpdateStudentFormValues,
): Promise<StudentSummary> {
  return apiPatch(`${BASE}/${id}`, token, stripEmpty(values));
}

export async function deleteStudent(token: string, id: string): Promise<void> {
  return apiDelete(`${BASE}/${id}`, token);
}

export async function bulkImportStudents(
  token: string,
  file: File,
  dryRun: boolean,
): Promise<BulkImportResponse> {
  const fd = new FormData();
  fd.append('file', file);
  return apiUpload(`${BASE}/bulk-import?dryRun=${dryRun ? 'true' : 'false'}`, token, fd);
}

export async function getPhotoUploadUrl(
  token: string,
  id: string,
  contentType: 'image/jpeg' | 'image/png' | 'image/webp',
): Promise<PhotoUploadResponse> {
  return apiPost(`${BASE}/${id}/photo-upload-url`, token, { contentType });
}

/** Drop empty strings / undefined so the API doesn't see them as explicit nulls. */
function stripEmpty(o: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === '' || v === undefined) continue;
    out[k] = v;
  }
  return out;
}
