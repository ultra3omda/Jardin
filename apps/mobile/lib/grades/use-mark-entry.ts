import type { EvaluationWithGrades } from '@/lib/api/evaluations';
import { useSaveMarks } from '@/lib/api/save-marks';
import i18n from '@/lib/i18n';
import { useMarkDrafts } from './mark-drafts';
import { markRows, type MarkDraft, type MarkRow } from './marks';

const NOTHING_TYPED: MarkDraft = {};

export interface MarkEntryRow extends MarkRow {
  /** Why what is typed is not on record, once it is known. */
  message: string | null;
}

/** The marks of one evaluation while they are typed, then saved together. */
export function useMarkEntry(sheet: EvaluationWithGrades) {
  const evaluationId = sheet.evaluation.id;
  const draft = useMarkDrafts(({ drafts }) => drafts[evaluationId]) ?? NOTHING_TYPED;
  const type = useMarkDrafts((store) => store.type);
  const release = useMarkDrafts((store) => store.release);
  const save = useSaveMarks(evaluationId, ({ studentId, typed }) =>
    release(evaluationId, studentId, typed),
  );

  const messageOf = ({ pupil, text, problem }: MarkRow): string | null => {
    if (problem) return problem;
    const failure = save.data?.[pupil.id];
    // The reason is about what was sent, not about what was typed since.
    if (failure?.typed !== text) return null;
    const { reason } = failure;
    const refusal = text === '' ? 'notRemoved' : 'refused';
    return i18n.t(`marks.problem.${refusal}`, { reason }).trim();
  };
  const rows: MarkEntryRow[] = markRows(sheet, draft).map((row) => ({
    ...row,
    message: messageOf(row),
  }));
  const changed = rows.filter(({ change }) => change);

  return {
    rows,
    type: (studentId: string, text: string) => type(evaluationId, studentId, text),
    /** Marks that saving would remove. */
    removals: changed.filter(({ text }) => text === ''),
    canSave: changed.length > 0,
    save: () => save.mutate(changed.flatMap(({ change }) => change ?? [])),
    isSaving: save.isPending,
    hasSaved: save.isSuccess,
  };
}
