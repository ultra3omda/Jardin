'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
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
  const columns = [tField('term'), tField('schoolYear'), tField('start'), tField('end')];
  return (
    <Table label={t('title')}>
      <TableHead>
        {columns.map((column) => (
          <Th key={column}>{column}</Th>
        ))}
        <Th>{tField('status')}</Th>
        <Th isActions>{tCommon('actions')}</Th>
      </TableHead>
      <TableBody>
        {terms.map((term) => (
          <Tr key={term.id}>
            <th scope="row" className={ROW_NAME}>
              {term.name}
            </th>
            <Td className="whitespace-nowrap tabular-nums">{term.schoolYear}</Td>
            <Td className="whitespace-nowrap tabular-nums">{day(term.startDate)}</Td>
            <Td className="whitespace-nowrap tabular-nums">{day(term.endDate)}</Td>
            <Td>
              <Status term={term} />
            </Td>
            <Td className="py-1">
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
  const tCommon = useTranslations('common');
  const value = `${term.name} ${term.schoolYear}`;
  const actions: [label: string, run: () => void][] = [
    term.isClosed
      ? [t('reopen'), () => onAct('reopen', term)]
      : [t('close'), () => onAct('close', term)],
    [tCommon('edit'), () => onEdit(term)],
    [tCommon('delete'), () => onAct('delete', term)],
  ];
  return (
    <div className="flex justify-end gap-2">
      {actions.map(([label, run]) => (
        <Button
          key={label}
          variant="outline"
          size="sm"
          aria-label={tCommon('labelled', { label, value })}
          onClick={run}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
