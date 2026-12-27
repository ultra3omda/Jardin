'use client';

import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import { SubjectName } from '@/components/classes/subject-mark';
import {
  RowLink,
  Table,
  TableBody,
  TableHead,
  Td,
  Th,
  Tr,
  UnderName,
  WIDE_ONLY,
} from '@/components/ui/data-table';
import { EditMenu } from '@/components/ui/edit-menu';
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
        <Th className={WIDE_ONLY}>{tField('class')}</Th>
        <Th className={WIDE_ONLY}>{tField('subject')}</Th>
        <Th className={WIDE_ONLY}>{tField('term')}</Th>
        <Th className={WIDE_ONLY}>{tField('date')}</Th>
        <Th isNumber className={WIDE_ONLY}>
          {t('scale')}
        </Th>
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
  const { day, list, mark } = useFormats();
  const { evaluation } = props;
  const { subjectEmoji, subjectName, isPeriodClosed } = evaluation;
  const closed = isPeriodClosed && <StatusChip role="neutral">{tTerms('closed')}</StatusChip>;
  return (
    <Tr href={marksPageOf(evaluation)}>
      <Td className="min-w-40 py-2 font-medium text-foreground">
        <RowLink>{evaluation.title}</RowLink>
        <UnderName>
          {list([
            evaluation.className,
            subjectName,
            evaluation.gradePeriodName,
            day(evaluation.date),
          ])}
          {closed && <div className="mt-1">{closed}</div>}
        </UnderName>
      </Td>
      <Td className={cn(WIDE_ONLY, 'text-muted-foreground')}>{evaluation.className}</Td>
      <Td className={cn(WIDE_ONLY, 'text-muted-foreground')}>
        <SubjectName subject={subjectName} emoji={subjectEmoji} />
      </Td>
      <Td className={cn(WIDE_ONLY, 'py-2 text-muted-foreground')}>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="whitespace-nowrap">{evaluation.gradePeriodName}</span>
          {closed}
        </span>
      </Td>
      <Td className={cn(WIDE_ONLY, 'whitespace-nowrap tabular-nums text-muted-foreground')}>
        {day(evaluation.date)}
      </Td>
      <Td isNumber className={WIDE_ONLY}>
        {mark(evaluation.maxScore)}
      </Td>
      <Td isNumber>{evaluation.gradeCount}</Td>
      <Td className="py-1">
        <RowActions {...props} />
      </Td>
    </Tr>
  );
}

/** What can still be changed: nothing once the term is closed, or for those who only read. */
function RowActions({ evaluation, canWrite, onEdit, onDelete }: EvaluationRowProps) {
  if (!canWrite || evaluation.isPeriodClosed) return null;
  return (
    <EditMenu
      name={evaluation.title}
      onEdit={() => onEdit(evaluation)}
      onDelete={() => onDelete(evaluation)}
    />
  );
}
