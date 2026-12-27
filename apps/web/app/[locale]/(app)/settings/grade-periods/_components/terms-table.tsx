'use client';

import { Lock, LockOpen } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn } from '@/lib/utils';
import {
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
import type { GradePeriod } from '@/lib/api/grade-periods';
import { useSchoolToday } from '@/lib/grades/school-terms';
import { useFormats } from '@/lib/i18n/use-formats';

import type { TermAction } from './term-action-dialog';

/** The name of a row, said with each of its cells: the look of `Td`, in a heading. */
const ROW_NAME = 'h-11 border-t border-hairline px-4 text-start font-medium text-foreground';

interface TermsTableProps {
  terms: GradePeriod[];
  onEdit: (term: GradePeriod) => void;
  onAct: (action: TermAction, term: GradePeriod) => void;
}

export function TermsTable({ terms, onEdit, onAct }: TermsTableProps): JSX.Element {
  const t = useTranslations('terms');
  const tCommon = useTranslations('common');
  const tField = useTranslations('fields');
  const { day } = useFormats();
  const tCalendar = useTranslations('calendar');
  const columns = [tField('schoolYear'), tField('start'), tField('end')];
  return (
    <Table label={t('title')}>
      <TableHead>
        <Th>{tField('term')}</Th>
        {columns.map((column) => (
          <Th key={column} className={WIDE_ONLY}>
            {column}
          </Th>
        ))}
        <Th>{tField('status')}</Th>
        <Th isActions>{tCommon('actions')}</Th>
      </TableHead>
      <TableBody>
        {terms.map((term) => (
          <Tr key={term.id}>
            <th scope="row" className={ROW_NAME}>
              {term.name}
              <UnderName>
                {tCalendar('fromTo', { start: day(term.startDate), end: day(term.endDate) })}
              </UnderName>
            </th>
            <Td className={cn(WIDE_ONLY, 'whitespace-nowrap tabular-nums')}>{term.schoolYear}</Td>
            <Td className={cn(WIDE_ONLY, 'whitespace-nowrap tabular-nums')}>
              {day(term.startDate)}
            </Td>
            <Td className={cn(WIDE_ONLY, 'whitespace-nowrap tabular-nums')}>{day(term.endDate)}</Td>
            <Td>
              <Status term={term} />
            </Td>
            <Td className="py-1 text-end">
              <Actions term={term} onEdit={onEdit} onAct={onAct} />
            </Td>
          </Tr>
        ))}
      </TableBody>
    </Table>
  );
}

function Status({ term }: { term: GradePeriod }): JSX.Element {
  const t = useTranslations('terms');
  const today = useSchoolToday();
  const [first, last] = [term.startDate, term.endDate].map((day) => day.slice(0, today.length));
  const isRunning = first <= today && today <= last;
  // Open, running or not, is the state where marks are taken; closed, nothing follows.
  return (
    <StatusChip role={term.isClosed ? 'neutral' : 'positive'}>
      {t(term.isClosed ? 'closed' : isRunning ? 'running' : 'open')}
    </StatusChip>
  );
}

function Actions({ term, onEdit, onAct }: { term: GradePeriod } & Omit<TermsTableProps, 'terms'>) {
  const t = useTranslations('terms');
  const value = `${term.name} ${term.schoolYear}`;
  return (
    <EditMenu
      name={value}
      onEdit={() => onEdit(term)}
      others={[
        term.isClosed
          ? { label: t('reopen'), icon: LockOpen, onSelect: () => onAct('reopen', term) }
          : { label: t('close'), icon: Lock, onSelect: () => onAct('close', term) },
      ]}
      onDelete={() => onAct('delete', term)}
    />
  );
}
