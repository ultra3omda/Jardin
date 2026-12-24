'use client';

import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import type { SchoolSubject } from '@/lib/api/subjects';
import { useFormats } from '@/lib/i18n/use-formats';

interface SubjectsTableProps {
  subjects: SchoolSubject[];
  onEdit: (subject: SchoolSubject) => void;
  /** Deletes a subject that nothing uses, archives any other. */
  onRemove: (subject: SchoolSubject) => void;
}

export function SubjectsTable({ subjects, ...actions }: SubjectsTableProps): JSX.Element {
  const t = useTranslations('subjects');
  const tCommon = useTranslations('common');
  const tField = useTranslations('fields');
  const columns = [tField('subject'), t('levels'), t('coefficient'), tCommon('actions')];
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
          {subjects.map((subject) => (
            <SubjectRow key={subject.id} subject={subject} {...actions} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

type SubjectRowProps = Omit<SubjectsTableProps, 'subjects'> & { subject: SchoolSubject };

function SubjectRow({ subject, onEdit, onRemove }: SubjectRowProps): JSX.Element {
  const t = useTranslations('subjects');
  const tCommon = useTranslations('common');
  const { mark } = useFormats();
  const nameOf = (label: string) => tCommon('labelled', { label, value: subject.name });
  const removal = subject.isUsed ? t('archive') : tCommon('delete');
  return (
    <tr className="border-b last:border-0 hover:bg-slate-50">
      <th scope="row" className="px-4 py-3 text-start font-medium text-navy-900">
        {subject.emoji && <span aria-hidden="true">{subject.emoji} </span>}
        {subject.name}
      </th>
      <td className="px-4 py-3">
        <Levels levels={subject.levels} />
      </td>
      <td className="px-4 py-3 text-navy-700">{mark(subject.coefficient)}</td>
      <td className="px-4 py-2">
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            aria-label={nameOf(tCommon('edit'))}
            onClick={() => onEdit(subject)}
          >
            {tCommon('edit')}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={nameOf(removal)}
            onClick={() => onRemove(subject)}
          >
            {removal}
          </Button>
        </div>
      </td>
    </tr>
  );
}

function Levels({ levels }: { levels: string[] }): JSX.Element {
  const t = useTranslations('subjects');
  if (levels.length === 0) {
    return <span className="text-muted-foreground">{t('allLevels')}</span>;
  }
  return (
    <ul className="flex flex-wrap gap-1">
      {levels.map((level) => (
        <li key={level} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-navy-700">
          {level}
        </li>
      ))}
    </ul>
  );
}
