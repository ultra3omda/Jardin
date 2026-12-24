import { parseDecimal, sanitizeDecimal } from '@klasso/ui-mobile';

import type { EvaluationWithGrades, SheetPupil } from '@/lib/api/evaluations';
import type { MarkChange } from '@/lib/api/save-marks';
import i18n from '@/lib/i18n';
import { decimalMark } from '@/lib/i18n/punctuation';

/** A mark, a scale or a coefficient as the reader writes it: 12,5 in French, 12.5 in English. */
export function scoreText(score: number): string {
  return String(score).replace('.', decimalMark());
}

/** An average, always with two decimals as on the report card: 12,50. */
export function averageText(average: number): string {
  return average.toFixed(2).replace('.', decimalMark());
}

/** What a field of marks keeps of what is typed in it. */
export function cleanMark(text: string): string {
  return sanitizeDecimal(text).replace('.', decimalMark());
}

/** Quarters and tenths: nobody marks finer, a third decimal is a slip of the finger. */
const THIRD_DECIMAL = /[.,]\d{3}/;

/** A mark with a decimal, to show how one is written. */
const EXAMPLE = 12.5;

/** Why a text is not a mark on this scale, or null. No text at all is no mark, not a mistake. */
function problemOf(text: string, maxScore: number): string | null {
  if (text === '') return null;
  const score = parseDecimal(text);
  if (score === null) {
    return i18n.t('marks.problem.notNumber', { example: scoreText(EXAMPLE) });
  }
  if (score > maxScore) {
    return i18n.t('marks.problem.tooHigh', { max: scoreText(maxScore) });
  }
  if (THIRD_DECIMAL.test(text)) return i18n.t('marks.problem.tooFine');
  return null;
}

/** What is typed on a sheet and not saved yet, by pupil. */
export type MarkDraft = Readonly<Record<string, string>>;

export interface MarkRow {
  pupil: SheetPupil;
  /** The mark on record. */
  saved: number | null;
  /** What the field shows. */
  text: string;
  /** Why the text cannot be saved. */
  problem: string | null;
  /** What saving would send, when the text is worth something else than the mark on record. */
  change: MarkChange | null;
}

/** The lines of a sheet: the marks on record, under what is typed over them. */
export function markRows(sheet: EvaluationWithGrades, draft: MarkDraft): MarkRow[] {
  const { maxScore } = sheet.evaluation;
  const scores = new Map(sheet.grades.map(({ studentId, score }) => [studentId, score]));
  return sheet.pupils.map((pupil) => {
    const saved = scores.get(pupil.id) ?? null;
    const typed = draft[pupil.id];
    if (typed === undefined) {
      return {
        pupil,
        saved,
        text: saved === null ? '' : scoreText(saved),
        problem: null,
        change: null,
      };
    }
    const problem = problemOf(typed, maxScore);
    const score = parseDecimal(typed);
    const isChange = !problem && score !== saved;
    return {
      pupil,
      saved,
      text: typed,
      problem,
      change: isChange ? { studentId: pupil.id, typed, score } : null,
    };
  });
}

/** A pupil in a list of the school: the family name first, in capitals. */
export function pupilName({ firstName, lastName }: SheetPupil): string {
  return `${lastName.toUpperCase()} ${firstName}`;
}
