import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError, fetchApi, isNetworkError } from './client';
import { EVALUATIONS_KEYS, type EvaluationWithGrades } from './evaluations';

/** A mark to record, or to remove when its score is null. */
export interface MarkChange {
  studentId: string;
  /** The text the score was read from. */
  typed: string;
  score: number | null;
}

/** What was not saved, by pupil: the text that was sent, and why it is not on record. */
export type MarkFailures = Readonly<Record<string, { typed: string; reason: string }>>;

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
