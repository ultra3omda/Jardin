'use client';

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, type KeyboardEvent } from 'react';

import type { SheetEvaluation, SheetPupil } from '@/lib/api/evaluations';
import { pupilName } from '@/lib/grades/pupil-name';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

import { ScoreCell } from './score-cell';
import type { CellState } from './unsaved-marks';

interface EvaluationCardProps {
  classId: string;
  evaluation: SheetEvaluation;
  /** Those of the class, then those who left it with a mark somewhere in the term. */
  pupils: SheetPupil[];
  canEdit: boolean;
  isOpen: boolean;
  onToggle: () => void;
  problemCount: number;
  onState: (cell: string, state: CellState | null) => void;
}

/** One test and its marks. Folded, it keeps what was typed in it. */
export function EvaluationCard(props: EvaluationCardProps): JSX.Element {
  const t = useTranslations('evaluations');
  const tMarks = useTranslations('marks');
  const { day, list, mark } = useFormats();
  const { evaluation, problemCount, isOpen, onToggle } = props;
  const [wasOpened, setWasOpened] = useState(isOpen);
  if (isOpen && !wasOpened) setWasOpened(true);
  const id = useId();

  return (
    <section aria-labelledby={`${id}-title`} className="rounded-xl border bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-5 py-4">
        <h2 className="text-base font-semibold text-navy-900">
          <button
            type="button"
            id={`${id}-title`}
            aria-expanded={isOpen}
            aria-controls={`${id}-marks`}
            onClick={onToggle}
            className="inline-flex items-center gap-2 rounded text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <ChevronDown
              aria-hidden="true"
              className={cn(
                'h-4 w-4 shrink-0 transition-transform',
                !isOpen && '-rotate-90 rtl:rotate-90',
              )}
            />
            {evaluation.title}
          </button>
        </h2>
        <p className="text-sm text-muted-foreground">
          {list([
            evaluation.subjectName,
            day(evaluation.date),
            t('outOf', { scale: mark(evaluation.maxScore) }),
          ])}
        </p>
        {problemCount > 0 && !isOpen && (
          <p className="w-full text-sm font-medium text-destructive">
            {tMarks('notSavedCount', { count: problemCount })}
          </p>
        )}
      </div>
      <div id={`${id}-marks`} hidden={!isOpen} className="border-t px-5 py-3">
        {wasOpened && <MarksTable {...props} />}
      </div>
    </section>
  );
}

function MarksTable(props: EvaluationCardProps): JSX.Element {
  const t = useTranslations('marks');
  const tClasses = useSchoolTexts('classes');
  const tField = useSchoolTexts('fields');
  const { mark } = useFormats();
  const { evaluation, pupils } = props;
  const scores = new Map(evaluation.grades.map(({ studentId, score }) => [studentId, score]));
  const listed = pupils.filter(({ id, leftClass }) => !leftClass || scores.has(id));
  // In a class of a past year, everybody has left: saying so on each line tells nothing.
  const tellsWhoLeft = pupils.some(({ leftClass }) => !leftClass);
  if (listed.length === 0) {
    return <p className="py-2 text-sm text-muted-foreground">{tClasses('noStudent')}</p>;
  }
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="text-start text-muted-foreground">
          <th scope="col" className="w-1/2 py-2 text-start font-medium">
            {tField('student')}
          </th>
          <th scope="col" className="py-2 text-start font-medium">
            {t('outOf', { scale: mark(evaluation.maxScore) })}
          </th>
        </tr>
      </thead>
      <tbody onKeyDown={goToNextMark}>
        {listed.map((pupil) => (
          <MarkRow
            key={pupil.id}
            {...props}
            pupil={pupil}
            score={scores.get(pupil.id) ?? null}
            tellsLeft={tellsWhoLeft && pupil.leftClass}
          />
        ))}
      </tbody>
    </table>
  );
}

interface MarkRowProps extends Pick<
  EvaluationCardProps,
  'classId' | 'evaluation' | 'canEdit' | 'onState'
> {
  pupil: SheetPupil;
  score: number | null;
  tellsLeft: boolean;
}

function MarkRow(props: MarkRowProps): JSX.Element {
  const t = useTranslations('marks');
  const { mark } = useFormats();
  const { classId, evaluation, canEdit, onState, pupil, score, tellsLeft } = props;
  return (
    <tr className="border-t">
      <th scope="row" className="py-2 pe-3 text-start font-normal text-ink-900">
        {pupilName(pupil)}
        {tellsLeft && <span className="block text-xs text-muted-foreground">{t('leftClass')}</span>}
      </th>
      <td className="py-2">
        {canEdit ? (
          <ScoreCell
            classId={classId}
            evaluationId={evaluation.id}
            pupil={pupil}
            score={score}
            maxScore={evaluation.maxScore}
            onState={onState}
          />
        ) : (
          <span>{score === null ? '—' : mark(score)}</span>
        )}
      </td>
    </tr>
  );
}

/** Enter goes down the column, like in a spreadsheet; leaving a cell saves it. */
function goToNextMark(event: KeyboardEvent<HTMLElement>): void {
  if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
  const cells = [...event.currentTarget.querySelectorAll('input')];
  const next = cells[cells.indexOf(event.target) + 1];
  if (next) next.focus();
  else event.target.blur();
}
