'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { Evaluation } from '@/lib/api/evaluations';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

interface EvaluationsTableProps {
  evaluations: Evaluation[];
  /** Whether this person enters marks; a closed term stays read-only for everybody. */
  canWrite: boolean;
  onEdit: (evaluation: Evaluation) => void;
  onDelete: (evaluation: Evaluation) => void;
}

export function EvaluationsTable({ evaluations, ...row }: EvaluationsTableProps): JSX.Element {
  const t = useTranslations('evaluations');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const tMarks = useTranslations('marks');
  const columns = [
    tField('title'),
    tField('class'),
    tField('subject'),
    tField('term'),
    tField('date'),
    t('scale'),
    tMarks('title'),
    tCommon('actions'),
  ];
  return (
    <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-slate-50 text-start text-xs font-semibold uppercase tracking-wide text-navy-700">
            {columns.map((column) => (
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
  const tTerms = useTranslations('terms');
  const { day, mark } = useFormats();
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
            {tTerms('closed')}
          </span>
        )}
      </td>
      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{day(evaluation.date)}</td>
      <td className="px-4 py-3">{mark(evaluation.maxScore)}</td>
      <td className="px-4 py-3">{evaluation.gradeCount}</td>
      <td className="px-4 py-2">
        <RowActions {...props} />
      </td>
    </tr>
  );
}

function RowActions({ evaluation, canWrite, onEdit, onDelete }: EvaluationRowProps): JSX.Element {
  const tCommon = useTranslations('common');
  const tMarks = useTranslations('marks');
  const { id, title, classId, gradePeriodId, isPeriodClosed } = evaluation;
  const nameOf = (label: string) => tCommon('labelled', { label, value: title });
  return (
    <div className="flex gap-1">
      <Button asChild variant="ghost" size="sm">
        <Link
          href={`/classes/${classId}/grades?period=${gradePeriodId}&evaluation=${id}` as never}
          aria-label={tMarks('of', { name: title })}
        >
          {tMarks('title')}
        </Link>
      </Button>
      {canWrite && !isPeriodClosed && (
        <>
          <Button
            variant="ghost"
            size="sm"
            aria-label={nameOf(tCommon('edit'))}
            onClick={() => onEdit(evaluation)}
          >
            {tCommon('edit')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive"
            aria-label={nameOf(tCommon('delete'))}
            onClick={() => onDelete(evaluation)}
          >
            {tCommon('delete')}
          </Button>
        </>
      )}
    </div>
  );
}
