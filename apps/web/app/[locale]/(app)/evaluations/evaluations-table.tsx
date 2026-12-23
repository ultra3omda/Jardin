'use client';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { Evaluation } from '@/lib/api/evaluations';
import { dayText } from '@/lib/grades/school-terms';
import { scoreText } from '@/lib/grades/score-input';

const COLUMNS = ['Titre', 'Classe', 'Matière', 'Période', 'Date', 'Barème', 'Notes', 'Actions'];

interface EvaluationsTableProps {
  evaluations: Evaluation[];
  /** Whether this person enters marks; a closed term stays read-only for everybody. */
  canWrite: boolean;
  onEdit: (evaluation: Evaluation) => void;
  onDelete: (evaluation: Evaluation) => void;
}

export function EvaluationsTable({ evaluations, ...row }: EvaluationsTableProps): JSX.Element {
  return (
    <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
            {COLUMNS.map((column) => (
              <th key={column} scope="col" className="px-4 py-3 text-start">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {evaluations.map((evaluation) => (
            <EvaluationRow key={evaluation.id} evaluation={evaluation} {...row} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

type EvaluationRowProps = Omit<EvaluationsTableProps, 'evaluations'> & { evaluation: Evaluation };

function EvaluationRow(props: EvaluationRowProps): JSX.Element {
  const { evaluation } = props;
  const { subjectEmoji, subjectName, isPeriodClosed } = evaluation;
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <td className="px-4 py-3 font-medium">{evaluation.title}</td>
      <td className="px-4 py-3 text-muted-foreground">{evaluation.className}</td>
      <td className="px-4 py-3 text-muted-foreground">
        {subjectEmoji ? `${subjectEmoji} ${subjectName}` : subjectName}
      </td>
      <td className="px-4 py-3 text-muted-foreground">
        <span className="whitespace-nowrap">{evaluation.gradePeriodName}</span>
        {isPeriodClosed && (
          <span className="mt-0.5 block w-fit rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">
            clôturée
          </span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
        {dayText(evaluation.date)}
      </td>
      <td className="px-4 py-3">{scoreText(evaluation.maxScore)}</td>
      <td className="px-4 py-3">{evaluation.gradeCount}</td>
      <td className="px-4 py-2">
        <RowActions {...props} />
      </td>
    </tr>
  );
}

function RowActions({ evaluation, canWrite, onEdit, onDelete }: EvaluationRowProps): JSX.Element {
  const { id, title, classId, gradePeriodId, isPeriodClosed } = evaluation;
  return (
    <div className="flex gap-1">
      <Button asChild variant="ghost" size="sm">
        <Link
          href={`/classes/${classId}/grades?period=${gradePeriodId}&evaluation=${id}` as never}
          aria-label={`Notes de ${title}`}
        >
          Notes
        </Link>
      </Button>
      {canWrite && !isPeriodClosed && (
        <>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Modifier ${title}`}
            onClick={() => onEdit(evaluation)}
          >
            Modifier
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive"
            aria-label={`Supprimer ${title}`}
            onClick={() => onDelete(evaluation)}
          >
            Supprimer
          </Button>
        </>
      )}
    </div>
  );
}
