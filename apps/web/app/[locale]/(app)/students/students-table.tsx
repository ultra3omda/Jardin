'use client';

import {
  isAllSelected,
  isStudentSelected,
  selectAllStudents,
  clearSelection,
  toggleStudent,
  type StudentSelection,
} from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';

import { StudentAvatar } from '@/components/students/student-avatar';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { StudentSummary } from '@/lib/api/students';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

interface Props {
  students: StudentSummary[];
  /** The address of the parent, for whoever may read it. */
  withContact: boolean;
  /** Left out for whoever cannot act on several pupils. */
  selection?: { value: StudentSelection; onChange: (next: StudentSelection) => void };
  /** Set in the archive: the way back for one pupil. */
  onRestore?: (student: StudentSummary) => void;
}

const HEAD = 'px-4 py-3 text-start text-xs font-semibold text-muted-foreground';
const CELL = 'px-4 py-3 text-sm';

export function StudentsTable({ students, ...options }: Props) {
  const t = useSchoolTexts('students');
  return (
    <div className="relative overflow-x-auto rounded-lg border bg-card">
      <table className="min-w-full divide-y divide-border" aria-label={t('list')}>
        <TableHead pageIds={students.map((s) => s.id)} {...options} />
        <tbody className="divide-y divide-border">
          {students.map((student) => (
            <StudentRow key={student.id} student={student} {...options} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Options = Omit<Props, 'students'>;

function TableHead(props: Options & { pageIds: string[] }) {
  const { pageIds, withContact, selection, onRestore } = props;
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  const columns = [
    tFields('name'),
    tFields('class'),
    withContact && t('parent'),
    t('birthDate'),
    onRestore && t('archivedOn'),
  ].filter((column) => typeof column === 'string');

  return (
    <thead className="bg-muted/50">
      <tr>
        {selection && (
          <th scope="col" className="w-10 px-4 py-3">
            <input
              type="checkbox"
              aria-label={tCommon('selectAll')}
              checked={isAllSelected(selection.value, pageIds)}
              onChange={(e) =>
                selection.onChange(e.target.checked ? selectAllStudents(pageIds) : clearSelection())
              }
            />
          </th>
        )}
        <th scope="col" className="w-12 px-4 py-3">
          <span className="sr-only">{t('photo')}</span>
        </th>
        {columns.map((column) => (
          <th key={column} scope="col" className={HEAD}>
            {column}
          </th>
        ))}
        <th scope="col" className={HEAD}>
          <span className="sr-only">{tCommon('actions')}</span>
        </th>
      </tr>
    </thead>
  );
}

function StudentRow(props: Options & { student: StudentSummary }) {
  const { student, withContact, selection, onRestore } = props;
  const t = useSchoolTexts('students');
  const tCommon = useTranslations('common');
  const { day, dayOf } = useFormats();
  const name = `${student.firstName} ${student.lastName}`;
  return (
    <tr className="hover:bg-muted/30">
      {selection && (
        <td className="px-4 py-3">
          <input
            type="checkbox"
            aria-label={t('select', { name })}
            checked={isStudentSelected(selection.value, student.id)}
            onChange={() => selection.onChange(toggleStudent(selection.value, student.id))}
          />
        </td>
      )}
      <td className="px-4 py-3">
        <StudentAvatar student={student} />
      </td>
      <td className={`${CELL} font-medium`}>
        {student.lastName} {student.firstName}
      </td>
      <td className={CELL}>
        {student.classroom || <span className="text-muted-foreground">{t('withoutClass')}</span>}
      </td>
      {withContact && (
        <td className={`${CELL} text-muted-foreground`}>{student.parentEmail || '—'}</td>
      )}
      <td className={CELL}>{day(student.dateOfBirth)}</td>
      {onRestore && <td className={CELL}>{student.archivedAt && dayOf(student.archivedAt)}</td>}
      <td className="px-4 py-3 text-end">
        <div className="flex items-center justify-end gap-3">
          {onRestore && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              aria-label={tCommon('labelled', { label: t('restore'), value: name })}
              onClick={() => onRestore(student)}
            >
              {t('restore')}
            </Button>
          )}
          <Link
            href={`/students/${student.id}`}
            className="text-sm font-medium text-primary hover:underline"
            aria-label={t('openNamed', { name })}
          >
            {t('open')}
          </Link>
        </div>
      </td>
    </tr>
  );
}
