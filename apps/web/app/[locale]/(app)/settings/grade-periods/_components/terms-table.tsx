'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import type { GradePeriod } from '@/lib/api/grade-periods';
import { useSchoolToday } from '@/lib/grades/school-terms';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

import type { TermAction } from './term-action-dialog';

interface TermsTableProps {
  terms: GradePeriod[];
  onEdit: (term: GradePeriod) => void;
  onAct: (action: TermAction, term: GradePeriod) => void;
}

export function TermsTable({ terms, onEdit, onAct }: TermsTableProps): JSX.Element {
  const tCommon = useTranslations('common');
  const tField = useTranslations('fields');
  const { day } = useFormats();
  const columns = [
    tField('term'),
    tField('schoolYear'),
    tField('start'),
    tField('end'),
    tField('status'),
    tCommon('actions'),
  ];
  return (
    <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-slate-50 text-xs font-semibold uppercase tracking-wide text-navy-700">
            {columns.map((column) => (
              <th key={column} scope="col" className="px-4 py-3 text-start">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {terms.map((term) => (
            <tr key={term.id} className="border-b last:border-0 hover:bg-slate-50">
              <th scope="row" className="px-4 py-3 text-start font-medium text-navy-900">
                {term.name}
              </th>
              <td className="px-4 py-3 text-navy-700">{term.schoolYear}</td>
              <td className="px-4 py-3 text-navy-700">{day(term.startDate)}</td>
              <td className="px-4 py-3 text-navy-700">{day(term.endDate)}</td>
              <td className="px-4 py-3">
                <Status term={term} />
              </td>
              <td className="px-4 py-2">
                <Actions term={term} onEdit={onEdit} onAct={onAct} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Status({ term }: { term: GradePeriod }): JSX.Element {
  const t = useTranslations('terms');
  const today = useSchoolToday();
  const [first, last] = [term.startDate, term.endDate].map((day) => day.slice(0, today.length));
  const isRunning = first <= today && today <= last;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
        term.isClosed ? 'bg-slate-100 text-slate-700' : 'bg-green-100 text-green-800',
      )}
    >
      {t(term.isClosed ? 'closed' : isRunning ? 'running' : 'open')}
    </span>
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
    <div className="flex gap-1">
      {actions.map(([label, run]) => (
        <Button
          key={label}
          variant="ghost"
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
