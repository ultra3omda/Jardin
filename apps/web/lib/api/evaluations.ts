'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource } from '@/lib/hooks/use-resource';

import { NO_ANSWER_STATUS } from './api-error';
import type { ListClassesResponse } from './classes';
import type { GradePeriod } from './grade-periods';
import { useGradebookWrite } from './gradebook-write';
import { ApiError, apiDelete, apiGet, apiPatch, apiPost, apiPut } from './http';
import { withQuery } from './query-string';

const BASE = '/api/evaluations';

/** What can be corrected in a test: its class, its subject and its term are chosen once. */
export interface EvaluationDetails {
  title: string;
  date: string;
  maxScore: number;
}

export interface NewEvaluation extends EvaluationDetails {
  classId: string;
  subjectId: string;
  gradePeriodId: string;
}

export interface Evaluation extends NewEvaluation {
  id: string;
  className: string;
  subjectName: string;
  subjectEmoji: string | null;
  gradePeriodName: string;
  schoolYear: string;
  isPeriodClosed: boolean;
  gradeCount: number;
}

export interface EvaluationFilters {
  classId?: string;
  gradePeriodId?: string;
  subjectId?: string;
  page?: number;
}

export interface EvaluationsPage {
  items: Evaluation[];
  total: number;
  page: number;
  pageSize: number;
}

/** One page of tests, the latest first: those of this school year, unless a filter says more. */
export const useEvaluations = (filters: EvaluationFilters) =>
  useResource<EvaluationsPage>(['evaluations', 'list', filters], (token) =>
    apiGet(withQuery(BASE, { ...filters }), token),
  );

export const useCreateEvaluation = () =>
  useGradebookWrite((token, input: NewEvaluation) => apiPost<{ id: string }>(BASE, token, input));

export const useUpdateEvaluation = () =>
  useGradebookWrite((token, { id, ...details }: { id: string } & EvaluationDetails) =>
    apiPatch<{ id: string }>(`${BASE}/${id}`, token, details),
  );

export const useDeleteEvaluation = () =>
  useGradebookWrite((token, id: string) => apiDelete(`${BASE}/${id}`, token));

/** The classes a person enters marks for: the whole school, or their own for a teacher. */
export const useGradedClasses = (options?: { enabled?: boolean }) =>
  useResource<ListClassesResponse>(
    ['classes', 'graded'],
    (token) => apiGet('/api/classes?mine=true', token),
    options,
  );

// ─── Grade sheet of a class ──────────────────────────────────────────────────

export interface SheetPupil {
  id: string;
  firstName: string;
  lastName: string;
  /** No longer in the class: listed for the marks received there. */
  leftClass: boolean;
}

export interface SheetEvaluation extends EvaluationDetails {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectEmoji: string | null;
  grades: { studentId: string; score: number }[];
}

export interface GradeSheet {
  classId: string;
  className: string;
  schoolYear: string;
  periods: GradePeriod[];
  period: GradePeriod | null;
  canEdit: boolean;
  pupils: SheetPupil[];
  evaluations: SheetEvaluation[];
}

/** The pupils of a class, its tests of a term (the one that runs by default) and every mark. */
export const useGradeSheet = (classId: string, gradePeriodId?: string) =>
  useResource<GradeSheet>(['evaluations', 'sheet', classId, gradePeriodId ?? 'current'], (token) =>
    apiGet(withQuery(`${BASE}/grid`, { classId, gradePeriodId }), token),
  );

/** The mark of one pupil in one test of a class. */
interface Mark {
  classId: string;
  evaluationId: string;
  studentId: string;
}

/** Saves a mark, or removes it when the score is null. Gives back what is now recorded. */
async function sendMark(
  token: string,
  { evaluationId, studentId }: Mark,
  score: number | null,
): Promise<number | null> {
  const path = `${BASE}/${evaluationId}/grades`;
  if (score !== null) {
    return (await apiPut<{ score: number }>(path, token, { studentId, score })).score;
  }
  try {
    await apiDelete(`${path}/${studentId}`, token);
  } catch (error) {
    // Removed meanwhile, from another device for instance: that is what was asked.
    if (!(error instanceof ApiError && error.code === 'GRADE_NOT_FOUND')) throw error;
  }
  return null;
}

function withMark(sheet: GradeSheet, mark: Mark, score: number | null): GradeSheet {
  return {
    ...sheet,
    evaluations: sheet.evaluations.map((evaluation) => {
      if (evaluation.id !== mark.evaluationId) return evaluation;
      const others = evaluation.grades.filter(({ studentId }) => studentId !== mark.studentId);
      const grades = score === null ? others : [...others, { studentId: mark.studentId, score }];
      return { ...evaluation, grades };
    }),
  };
}

const SERVER_ERROR = 500;
const RETRIES = 2;

/** No answer, or a server that failed: worth another try, unlike a refusal. */
function isTemporary(error: unknown): boolean {
  return (
    error instanceof ApiError && (error.status === NO_ANSWER_STATUS || error.status >= SERVER_ERROR)
  );
}

/**
 * Saves one mark of a sheet on screen, and removes it for `null`. The sheet is corrected in
 * place: reading it again after each mark of a class would be thirty more requests.
 */
export function useSaveMark(mark: Mark) {
  const token = useAuthStore((s) => s.accessToken);
  const client = useQueryClient();
  return useMutation({
    // Without a network a mark waits, its cell says so, and it leaves when the network is back.
    networkMode: 'online',
    // Two changes of the same mark leave one after the other: the last one typed stays.
    scope: { id: `mark:${mark.evaluationId}:${mark.studentId}` },
    mutationFn: (score: number | null) => sendMark(requireToken(token), mark, score),
    retry: (failures, error) => failures < RETRIES && isTemporary(error),
    onSuccess: (score) => {
      const sheets = { queryKey: ['evaluations', 'sheet', mark.classId] };
      client.setQueriesData<GradeSheet>(sheets, (sheet) => sheet && withMark(sheet, mark, score));
      // A sheet being read at this moment may come back with the previous mark.
      void client.invalidateQueries({
        ...sheets,
        predicate: ({ state }) => state.fetchStatus === 'fetching',
      });
      void client.invalidateQueries({ queryKey: ['evaluations', 'list'] });
      void client.invalidateQueries({ queryKey: ['bulletins'] });
    },
  });
}

// ─── Marks of a parent's children ────────────────────────────────────────────

export interface SubjectAverage {
  subjectId: string;
  subjectName: string;
  subjectEmoji?: string | null;
  grade: number | null;
  outOf: number;
  coefficient: number;
}

export interface ChildGrades {
  studentId: string;
  childName: string;
  className: string;
  /** The term these marks are from. */
  period: { id: string; name: string; schoolYear: string } | null;
  subjects: SubjectAverage[];
  average: number | null;
}

/** The averages of each child, for a term or for the one that runs. */
export const useMyGrades = (gradePeriodId?: string, options?: { enabled?: boolean }) =>
  useResource<ChildGrades[]>(
    ['evaluations', 'my-grades', gradePeriodId ?? 'current'],
    (token) => apiGet(withQuery(`${BASE}/my-grades`, { gradePeriodId }), token),
    options,
  );
