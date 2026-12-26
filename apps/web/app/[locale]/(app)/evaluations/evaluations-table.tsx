'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { RowLink, Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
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

/** Where the marks of an evaluation are entered and read: the whole row leads there. */
export const marksPageOf = ({ id, classId, gradePeriodId }: Evaluation): string =>
  `/classes/${classId}/grades?period=${gradePeriodId}&evaluation=${id}`;

export function EvaluationsTable({ evaluations, ...row }: EvaluationsTableProps): JSX.Element {
  const t = useTranslations('evaluations');
  const tCommon = useTranslations('common');
  const tField = useSchoolTexts('fields');
  const tMarks = useTranslations('marks');
  return (
    <Table label={t('title')}>
      <TableHead>
        <Th>{tField('title')}</Th>
        <Th>{tField('class')}</Th>
        <Th>{tField('subject')}</Th>
        <Th>{tField('term')}</Th>
        <Th>{tField('date')}</Th>
        <Th isNumber>{t('scale')}</Th>
        <Th isNumber>{tMarks('title')}</Th>
        <Th isActions>{tCommon('actions')}</Th>
      </TableHead>
      <TableBody>
        {evaluations.map((evaluation) => (
          <EvaluationRow key={evaluation.id} evaluation={evaluation} {...row} />
        ))}
      </TableBody>
    </Table>
  );
}

type EvaluationRowProps = Omit<EvaluationsTableProps, 'evaluations'> & { evaluation: Evaluation };

function EvaluationRow(props: EvaluationRowProps): JSX.Element {
  const tTerms = useTranslations('terms');
  const { day, mark } = useFormats();
  const { evaluation } = props;
  const { subjectEmoji, subjectName, isPeriodClosed } = evaluation;
  return (
    <Tr href={marksPageOf(evaluation)}>
      <Td className="min-w-40 font-medium text-foreground">
        <RowLink>{evaluation.title}</RowLink>
      </Td>
      <Td className="text-muted-foreground">{evaluation.className}</Td>
      <Td className="text-muted-foreground">
        {/* The picture of a subject stays on the line of its name. */}
        {subjectEmoji ? `${subjectEmoji}\u00a0${subjectName}` : subjectName}
      </Td>
      <Td className="py-2 text-muted-foreground">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="whitespace-nowrap">{evaluation.gradePeriodName}</span>
          {isPeriodClosed && <StatusChip role="neutral">{tTerms('closed')}</StatusChip>}
        </span>
      </Td>
      <Td className="whitespace-nowrap tabular-nums text-muted-foreground">
        {day(evaluation.date)}
      </Td>
      <Td isNumber>{mark(evaluation.maxScore)}</Td>
      <Td isNumber>{evaluation.gradeCount}</Td>
      <Td className="py-1">
        <RowActions {...props} />
      </Td>
    </Tr>
  );
}

/** What can still be changed: nothing once the term is closed, or for those who only read. */
function RowActions({ evaluation, canWrite, onEdit, onDelete }: EvaluationRowProps) {
  const tCommon = useTranslations('common');
  if (!canWrite || evaluation.isPeriodClosed) return null;
  const nameOf = (label: string) => tCommon('labelled', { label, value: evaluation.title });
  return (
    <div className="flex justify-end gap-1">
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
        className="text-negative"
        aria-label={nameOf(tCommon('delete'))}
        onClick={() => onDelete(evaluation)}
      >
        {tCommon('delete')}
      </Button>
    </div>
  );
}
