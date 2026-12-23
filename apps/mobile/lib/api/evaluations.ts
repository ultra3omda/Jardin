import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, fetchApi, isNetworkError } from './client';
import { LIVE_DATA_STALE_MS } from './live-data';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SubjectGrade {
  subjectName: string;
  subjectEmoji?: string;
  grade: number | null;
  outOf: number;
  coefficient: number;
}

export interface ChildGrades {
  childName: string;
  className: string;
  subjects: SubjectGrade[];
  average: number | null;
}

export interface ClassEvalStats {
  className: string;
  subjectName: string;
  average: number | null;
  studentCount: number;
  doneCount: number;
}

export interface AdminClassPerf {
  className: string;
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

/** A mark to record, or to remove when its score is null. */
export interface MarkChange {
  studentId: string;
  /** The text the score was read from. */
  typed: string;
  score: number | null;
}

/** What was not saved, by pupil: the text that was sent, and why it is not on record. */
export type MarkFailures = Readonly<Record<string, { typed: string; reason: string }>>;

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
  myGrades: () => ['evaluations', 'my-grades'] as const,
  myClasses: () => ['evaluations', 'my-classes'] as const,
  adminPerf: () => ['evaluations', 'admin-perf'] as const,
  detail: (id: string) => ['evaluations', 'detail', id] as const,
} as const;

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

/**
 * For PARENT role — returns grades for all children linked to this parent.
 */
export function useMyGrades() {
  return useQuery({
    queryKey: EVALUATIONS_KEYS.myGrades(),
    queryFn: () => fetchApi<ChildGrades[]>('/api/evaluations/my-grades'),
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

async function saveMark(evaluationId: string, { studentId, score }: MarkChange): Promise<void> {
  const grades = `/api/evaluations/${evaluationId}/grades`;
  if (score !== null) {
    await fetchApi(grades, { method: 'PUT', body: JSON.stringify({ studentId, score }) });
    return;
  }
  try {
    await fetchApi(`${grades}/${studentId}`, { method: 'DELETE' });
  } catch (error) {
    // Already gone: that is what was asked for.
    if (!(error instanceof ApiError && error.code === 'GRADE_NOT_FOUND')) throw error;
  }
}

const TOO_MANY_REQUESTS = 429;
/** The session ended, the school used up its requests, or the server is down: not about one pupil. */
const OUTAGES: readonly number[] = [401, TOO_MANY_REQUESTS, 502, 503, 504];

const isOutage = (error: unknown) =>
  isNetworkError(error) || (error instanceof ApiError && OUTAGES.includes(error.status));

function failureReason(error: unknown): string {
  if (error instanceof ApiError && error.status === TOO_MANY_REQUESTS) {
    return "Trop de demandes en même temps dans l'école. Patientez une minute, puis réessayez.";
  }
  return error instanceof Error ? error.message : '';
}

function withMark(sheet: EvaluationWithGrades, { studentId, score }: MarkChange) {
  const others = sheet.grades.filter((grade) => grade.studentId !== studentId);
  return { ...sheet, grades: score === null ? others : [...others, { studentId, score }] };
}

/**
 * Saves marks one after the other. A refusal concerns one pupil: the next marks still leave.
 * In an outage they would fail too: they wait for the next try. Resolves with what is not saved.
 */
async function saveMarks(
  evaluationId: string,
  marks: MarkChange[],
  onSaved: (mark: MarkChange) => void,
): Promise<MarkFailures> {
  const failures: Record<string, MarkFailures[string]> = {};
  let isDown = false;
  for (const mark of marks) {
    const { studentId, typed } = mark;
    if (isDown) {
      failures[studentId] = { typed, reason: '' };
      continue;
    }
    try {
      await saveMark(evaluationId, mark);
      onSaved(mark);
    } catch (error) {
      failures[studentId] = { typed, reason: failureReason(error) };
      isDown = isOutage(error);
    }
  }
  return failures;
}

/** Saves the marks of a sheet, and keeps the sheet on screen in step with what is on record. */
export function useSaveMarks(evaluationId: string, onSaved: (mark: MarkChange) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (marks: MarkChange[]) =>
      saveMarks(evaluationId, marks, (mark) => {
        client.setQueryData<EvaluationWithGrades>(
          EVALUATIONS_KEYS.detail(evaluationId),
          (sheet) => sheet && withMark(sheet, mark),
        );
        onSaved(mark);
      }),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: EVALUATIONS_KEYS.all });
    },
  });
}

export function deleteEvaluation(id: string): Promise<void> {
  return fetchApi<void>(`/api/evaluations/${id}`, { method: 'DELETE' });
}
