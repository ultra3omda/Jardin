import { Button } from '@/components/ui/button';
import type { GradePeriod } from '@/lib/api/grade-periods';
import { dayText, useSchoolToday } from '@/lib/grades/school-terms';
import { cn } from '@/lib/utils';

import type { TermAction } from './term-action-dialog';

interface TermsTableProps {
  terms: GradePeriod[];
  onEdit: (term: GradePeriod) => void;
  onAct: (action: TermAction, term: GradePeriod) => void;
}

export function TermsTable({ terms, onEdit, onAct }: TermsTableProps): JSX.Element {
  return (
    <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-slate-50 text-xs font-semibold uppercase tracking-wide text-navy-700">
            {['Période', 'Année scolaire', 'Début', 'Fin', 'Statut', 'Actions'].map((column) => (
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
              <td className="px-4 py-3 text-navy-700">{dayText(term.startDate)}</td>
              <td className="px-4 py-3 text-navy-700">{dayText(term.endDate)}</td>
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
      {term.isClosed ? 'Clôturée' : isRunning ? 'En cours' : 'Ouverte'}
    </span>
  );
}

function Actions({ term, onEdit, onAct }: { term: GradePeriod } & Omit<TermsTableProps, 'terms'>) {
  const fullName = `${term.name} ${term.schoolYear}`;
  const actions: [label: string, run: () => void][] = [
    term.isClosed
      ? ['Rouvrir', () => onAct('reopen', term)]
      : ['Clôturer', () => onAct('close', term)],
    ['Modifier', () => onEdit(term)],
    ['Supprimer', () => onAct('delete', term)],
  ];
  return (
    <div className="flex gap-1">
      {actions.map(([label, run]) => (
        <Button
          key={label}
          variant="ghost"
          size="sm"
          aria-label={`${label} ${fullName}`}
          onClick={run}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
