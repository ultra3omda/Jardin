'use client';

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';

import { Card } from '@/components/ui/card';
import type { SheetEvaluation, SheetPupil } from '@/lib/api/evaluations';
import { pupilName } from '@/lib/grades/pupil-name';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

import { ScoreCell } from './score-cell';
import type { CellState } from './unsaved-marks';

/** The header of the shared table: pale, without capitals, starting where its cells start. */
const HEADING = 'h-10 bg-sunken text-start text-sm font-medium text-muted-foreground';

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
    <Card asChild>
      <section aria-labelledby={`${id}-title`}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-5">
          <h2 className="text-base font-semibold leading-6 text-foreground">
            <FoldButton id={id} isOpen={isOpen} onToggle={onToggle}>
              {evaluation.title}
            </FoldButton>
          </h2>
          <p className="text-sm tabular-nums text-muted-foreground">
            {list([
              evaluation.subjectName,
              day(evaluation.date),
              t('outOf', { scale: mark(evaluation.maxScore) }),
            ])}
          </p>
          {problemCount > 0 && !isOpen && (
            <p className="w-full pb-2 text-sm font-medium text-negative">
              {tMarks('notSavedCount', { count: problemCount })}
            </p>
          )}
        </div>
        <div id={`${id}-marks`} hidden={!isOpen} className="border-t border-hairline">
          {wasOpened && <MarksTable {...props} />}
        </div>
      </section>
    </Card>
  );
}

interface FoldButtonProps extends Pick<EvaluationCardProps, 'isOpen' | 'onToggle'> {
  /** Of the card: the title and the marks take their own from it. */
  id: string;
  children: ReactNode;
}

/** The title of a test, which folds and unfolds its marks. */
function FoldButton({ id, isOpen, onToggle, children }: FoldButtonProps): JSX.Element {
  return (
    <button
      type="button"
      id={`${id}-title`}
      aria-expanded={isOpen}
      aria-controls={`${id}-marks`}
      onClick={onToggle}
      className="inline-flex min-h-11 items-center gap-2 rounded-sm text-start ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {/* It only says which way the card is: it does not turn, the marks appear at once. */}
      <ChevronDown
        aria-hidden="true"
        className={cn(
          'h-5 w-5 shrink-0 text-muted-foreground',
          !isOpen && '-rotate-90 rtl:rotate-90',
        )}
      />
      {children}
    </button>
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
    return (
      <p className="px-4 py-3 text-sm text-muted-foreground sm:px-5">{tClasses('noStudent')}</p>
    );
  }
  return (
    <table className="w-full text-sm">
      <thead>
        <tr>
          <th scope="col" className={cn(HEADING, 'w-1/2 ps-4 sm:ps-5')}>
            {tField('student')}
          </th>
          <th scope="col" className={cn(HEADING, 'pe-4 sm:pe-5')}>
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
    <tr className="border-t border-hairline">
      <th scope="row" className="py-1.5 pe-3 ps-4 text-start font-normal text-foreground sm:ps-5">
        {pupilName(pupil)}
        {tellsLeft && <span className="block text-muted-foreground">{t('leftClass')}</span>}
      </th>
      <td className="py-1.5 pe-4 sm:pe-5">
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
          <span className="flex min-h-11 items-center font-semibold tabular-nums text-foreground">
            {score === null ? '—' : mark(score)}
          </span>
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
