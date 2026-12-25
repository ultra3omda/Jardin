'use client';

import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api/http';
import { useResource } from '@/lib/hooks/use-resource';

import { useGradebookWrite } from './gradebook-write';

const BASE = '/api/subjects';

export interface Subject {
  id: string;
  name: string;
  code: string | null;
  emoji: string | null;
  coefficient: number;
  levels: string[];
}

/** A subject as the settings show it. */
export interface SchoolSubject extends Subject {
  /** Since when it is put aside: no longer offered, while its marks and homework stay. */
  archivedAt: string | null;
  /** By a test or a homework: it can be archived, not deleted. */
  isUsed: boolean;
}

export interface SubjectInput {
  name: string;
  emoji: string;
  coefficient: number;
  levels: string[];
}

export interface TeacherSubject {
  subjectId: string;
  name: string;
  emoji: string | null;
}

export const listSubjects = (token: string) =>
  apiGet<{ items: Subject[]; total: number }>(BASE, token);

/** The subjects a test or a lesson can be about. */
export const useSubjects = (options?: { enabled?: boolean }) =>
  useResource(['subjects', 'active'], listSubjects, options);

/** Every subject of the school, archived ones included. */
export const useSchoolSubjects = () =>
  useResource<{ items: SchoolSubject[] }>(['subjects', 'with-archived'], (token) =>
    apiGet(`${BASE}?includeArchived=true`, token),
  );

export const useCreateSubject = () =>
  useGradebookWrite((token, input: SubjectInput) => apiPost<SchoolSubject>(BASE, token, input));

/** Corrects a subject, archives it (`archived: true`) or brings it back. */
export const useUpdateSubject = () =>
  useGradebookWrite(
    (token, { id, ...changes }: { id: string } & Partial<SubjectInput & { archived: boolean }>) =>
      apiPatch<SchoolSubject>(`${BASE}/${id}`, token, changes),
  );

export const useDeleteSubject = () =>
  useGradebookWrite((token, id: string) => apiDelete(`${BASE}/${id}`, token));

// ── Teacher ↔ subjects (affectations) ────────────────────────────────────────
export const listTeacherSubjects = (token: string, teacherId: string) =>
  apiGet<{ items: TeacherSubject[] }>(`/api/teachers/${teacherId}/subjects`, token);

export const setTeacherSubjects = (token: string, teacherId: string, subjectIds: string[]) =>
  apiPatch<{ items: TeacherSubject[] }>(`/api/teachers/${teacherId}/subjects`, token, {
    subjectIds,
  });
