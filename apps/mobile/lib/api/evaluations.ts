import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { fetchApi } from './client';
import { LIVE_DATA_STALE_MS } from './live-data';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface Term {
  id: string;
  name: string;
  schoolYear: string;
}

export interface SubjectGrade {
  subjectId: string;
  subjectName: string;
  subjectEmoji?: string;
  grade: number | null;
  outOf: number;
  coefficient: number;
}

export interface ChildGrades {
  studentId: string;
  childName: string;
  className: string;
  /** The term the grades are from; null while the school has none. */
  period: Term | null;
  subjects: SubjectGrade[];
  average: number | null;
}

export interface ClassEvalStats {
  classId: string;
  className: string;
  subjectName: string;
  period: Term;
  average: number | null;
  studentCount: number;
  doneCount: number;
}

export interface AdminClassPerf {
  classId: string;
  className: string;
  period: Term;
  overall: number | null;
  topSubject: string;
  studentCount: number;
}

// Lot 3 — gestion des évaluations (admin + enseignant)

export interface Evaluation {
  id: string;
  classId: string;
  subjectId: string;
  gradePeriodId: string;
  title: string;
  date: string;
  maxScore: number;
  className: string;
  subjectName: string;
  gradePeriodName: string;
  schoolYear: string;
  /** Its marks can no longer be changed. */
  isPeriodClosed: boolean;
  gradeCount: number;
}

export interface Grade {
  studentId: string;
  score: number;
}

export interface SheetPupil {
  id: string;
  firstName: string;
  lastName: string;
  /** No longer in the class; there for the mark received in it. */
  leftClass: boolean;
}

/** An evaluation with everything needed to mark it: its pupils come with it. */
export interface EvaluationWithGrades {
  evaluation: Evaluation;
  grades: Grade[];
  pupils: SheetPupil[];
  /** Whether this person may enter marks in it today. */
  canEdit: boolean;
}

export interface CreateEvaluationInput {
  classId: string;
  subjectId: string;
  gradePeriodId: string;
  title: string;
  date: string;
  maxScore: number;
}

export interface EvaluationFilters {
  classId?: string;
  gradePeriodId?: string;
}

interface EvaluationPage {
  items: Evaluation[];
  total: number;
  page: number;
  pageSize: number;
}

// ---------------------------------------------------------------------------
// Query keys
// ---------------------------------------------------------------------------

export const EVALUATIONS_KEYS = {
  all: ['evaluations'] as const,
  myGrades: (gradePeriodId = '') => ['evaluations', 'my-grades', gradePeriodId] as const,
  myClasses: () => ['evaluations', 'my-classes'] as const,
  adminPerf: () => ['evaluations', 'admin-perf'] as const,
  detail: (id: string) => ['evaluations', 'detail', id] as const,
} as const;

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

/**
 * For PARENT role — returns grades for all children linked to this parent,
 * in the current term unless another one is asked for.
 */
export function useMyGrades(gradePeriodId?: string) {
  const query = gradePeriodId ? `?gradePeriodId=${encodeURIComponent(gradePeriodId)}` : '';
  return useQuery({
    queryKey: EVALUATIONS_KEYS.myGrades(gradePeriodId),
    queryFn: () => fetchApi<ChildGrades[]>(`/api/evaluations/my-grades${query}`),
    staleTime: LIVE_DATA_STALE_MS,
  });
}

/**
 * For TEACHER role — returns evaluation stats per class/subject.
 */
export function useMyClasses() {
  return useQuery({
    queryKey: EVALUATIONS_KEYS.myClasses(),
    queryFn: () => fetchApi<ClassEvalStats[]>('/api/evaluations/my-classes'),
  });
}

/**
 * For SCHOOL_ADMIN role — returns performance summary per class.
 */
export function useAdminClassPerf() {
  return useQuery({
    queryKey: EVALUATIONS_KEYS.adminPerf(),
    queryFn: () => fetchApi<AdminClassPerf[]>('/api/evaluations/admin-perf'),
  });
}

// ── Management (admin + teacher) ─────────────────────────────────────────────

/** An evaluation created between two pages pushes the last one of a page onto the next. */
function withoutDuplicates(evaluations: Evaluation[]): Evaluation[] {
  return [...new Map(evaluations.map((evaluation) => [evaluation.id, evaluation])).values()];
}

/**
 * The evaluations of this school year, or of the class or term asked for, latest first;
 * `fetchNextPage` adds older ones. Teachers get those of their classes.
 */
export function useEvaluations({ classId, gradePeriodId }: EvaluationFilters) {
  return useInfiniteQuery({
    queryKey: ['evaluations', 'list', classId ?? '', gradePeriodId ?? ''] as const,
    queryFn: ({ pageParam }) => {
      const query = new URLSearchParams({ page: String(pageParam) });
      if (classId) query.append('classId', classId);
      if (gradePeriodId) query.append('gradePeriodId', gradePeriodId);
      return fetchApi<EvaluationPage>(`/api/evaluations?${query.toString()}`);
    },
    initialPageParam: 1,
    getNextPageParam: ({ page, pageSize, total }) => (page * pageSize < total ? page + 1 : null),
    select: ({ pages }) => ({
      total: pages[0]?.total ?? 0,
      items: withoutDuplicates(pages.flatMap(({ items }) => items)),
    }),
  });
}

/** A single evaluation with its grades (for grade entry). */
export function useEvaluationDetail(id: string) {
  return useQuery({
    queryKey: EVALUATIONS_KEYS.detail(id),
    queryFn: () => fetchApi<EvaluationWithGrades>(`/api/evaluations/${id}`),
    enabled: !!id,
  });
}

export function createEvaluation(input: CreateEvaluationInput): Promise<{ id: string }> {
  return fetchApi<{ id: string }>('/api/evaluations', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function deleteEvaluation(id: string): Promise<void> {
  return fetchApi<void>(`/api/evaluations/${id}`, { method: 'DELETE' });
}
