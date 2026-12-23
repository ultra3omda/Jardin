'use client';

import { useResource, type UseResourceResult } from '@/lib/hooks/use-resource';

import { apiDelete, apiGet, apiPatch, apiPost } from './http';

/** V4 — Classes / EDT API client (REST). */
const BASE = '/api/classes';

export interface TeacherSummary {
  id: string;
  firstName: string;
  lastName: string;
  /** `false` once the account is closed. Only the direction is told, to hand the lessons over. */
  isActive: boolean;
  /** Left out for a parent. */
  email?: string;
}

export interface ClassTeacher {
  id: string;
  classId: string;
  teacherUserId: string;
  subject: string;
  isMainTeacher: boolean;
  createdAt: string;
  teacher?: TeacherSummary;
}

export interface TimeSlot {
  id: string;
  classId: string;
  dayOfWeek: number;
  periodStart: string;
  periodEnd: string;
  subject: string;
  teacherUserId?: string | null;
  room?: string | null;
  createdAt: string;
  updatedAt: string;
  teacher?: TeacherSummary | null;
}

export interface SchoolClass {
  id: string;
  name: string;
  level: string;
  schoolYear: string;
  createdAt: string;
  updatedAt: string;
  /** Current pupils of the class. Left out of the file of a single class. */
  studentCount?: number;
  teachers?: ClassTeacher[];
  timeSlots?: TimeSlot[];
}

export interface ListClassesResponse {
  items: SchoolClass[];
  total: number;
}

export async function listClasses(token: string, schoolYear?: string): Promise<ListClassesResponse> {
  const qs = schoolYear ? `?schoolYear=${encodeURIComponent(schoolYear)}` : '';
  return apiGet(`${BASE}${qs}`, token);
}

/** Every class the account may see, all school years together: see `lib/school/class-years.ts`. */
export function useClasses(options?: { enabled?: boolean }): UseResourceResult<SchoolClass[]> {
  return useResource(
    ['classes', 'all-years'],
    async (token) => (await listClasses(token)).items,
    options,
  );
}

export async function getClass(token: string, id: string): Promise<SchoolClass> {
  return apiGet(`${BASE}/${id}`, token);
}

export async function createClass(
  token: string,
  payload: { name: string; level: string; schoolYear: string },
): Promise<SchoolClass> {
  return apiPost(BASE, token, payload);
}

export async function createTimeSlot(
  token: string,
  classId: string,
  payload: {
    dayOfWeek: number;
    periodStart: string;
    periodEnd: string;
    subject: string;
    teacherUserId?: string;
    room?: string;
  },
): Promise<TimeSlot> {
  return apiPost(`${BASE}/${classId}/timeslots`, token, payload);
}

export async function deleteTimeSlot(token: string, slotId: string): Promise<void> {
  return apiDelete(`${BASE}/timeslots/${slotId}`, token);
}

/** Assign a teacher (User role=TEACHER) to a class for a given subject. */
export async function assignTeacher(
  token: string,
  classId: string,
  payload: { teacherUserId: string; subject: string; isMainTeacher?: boolean },
): Promise<ClassTeacher> {
  return apiPost(`${BASE}/${classId}/teachers`, token, payload);
}

/** Remove a teacher↔class assignment by its ClassTeacher id. */
export async function removeClassTeacher(token: string, assignmentId: string): Promise<void> {
  return apiDelete(`${BASE}/teachers/${assignmentId}`, token);
}

export async function updateClass(
  token: string,
  id: string,
  payload: { name?: string; level?: string; schoolYear?: string },
): Promise<SchoolClass> {
  return apiPatch(`${BASE}/${id}`, token, payload);
}

export async function deleteClass(token: string, id: string): Promise<void> {
  return apiDelete(`${BASE}/${id}`, token);
}
