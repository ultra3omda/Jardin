'use client';

import type { Route } from 'next';
import {
  isAllSelected,
  isStudentSelected,
  selectAllStudents,
  clearSelection,
  toggleStudent,
  type StudentSelection,
} from '@ecole-saas/shared';

import { StudentAvatar } from '@/components/students/student-avatar';
import { Button } from '@/components/ui/button';
import { Link } from '@/i18n/routing';
import type { StudentSummary } from '@/lib/api/students';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { formatDay, formatEventDay } from '@/lib/ui/format-day';

interface Props {
  students: StudentSummary[];
  /** The address of the parent, for whoever may read it. */
  withContact: boolean;
  /** Left out for whoever cannot act on several pupils. */
  selection?: { value: StudentSelection; onChange: (next: StudentSelection) => void };
  /** Set in the archive: the way back for one pupil. */
  onRestore?: (student: StudentSummary) => void;
}

const HEAD =
  'px-4 py-3 text-start text-xs font-semibold uppercase tracking-wide text-muted-foreground';
const CELL = 'px-4 py-3 text-sm';

export function StudentsTable({ students, withContact, selection, onRestore }: Props) {
  const timeZone = useAuthStore((s) => s.tenant?.timezone);
  const pageIds = students.map((s) => s.id);
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="min-w-full divide-y divide-border" aria-label="Liste des élèves">
        <thead className="bg-muted/50">
          <tr>
            {selection && (
              <th scope="col" className="w-10 px-4 py-3">
                <input
                  type="checkbox"
                  aria-label="Tout sélectionner"
                  checked={isAllSelected(selection.value, pageIds)}
                  onChange={(e) =>
                    selection.onChange(
                      e.target.checked ? selectAllStudents(pageIds) : clearSelection(),
                    )
                  }
                />
              </th>
            )}
            <th scope="col" className="w-12 px-4 py-3">
              <span className="sr-only">Photo</span>
            </th>
            <th scope="col" className={HEAD}>
              Nom
            </th>
            <th scope="col" className={HEAD}>
              Classe
            </th>
            {withContact && (
              <th scope="col" className={HEAD}>
                Parent
              </th>
            )}
            <th scope="col" className={HEAD}>
              Date de naissance
            </th>
            {onRestore && (
              <th scope="col" className={HEAD}>
                Archivé le
              </th>
            )}
            <th scope="col" className={HEAD}>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {students.map((s) => (
            <tr key={s.id} className="hover:bg-muted/30">
              {selection && (
                <td className="px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label={`Sélectionner ${s.firstName} ${s.lastName}`}
                    checked={isStudentSelected(selection.value, s.id)}
                    onChange={() => selection.onChange(toggleStudent(selection.value, s.id))}
                  />
                </td>
              )}
              <td className="px-4 py-3">
                <StudentAvatar student={s} />
              </td>
              <td className={`${CELL} font-medium`}>
                {s.lastName} {s.firstName}
              </td>
              <td className={CELL}>
                {s.classroom || <span className="text-muted-foreground">Sans classe</span>}
              </td>
              {withContact && (
                <td className={`${CELL} text-muted-foreground`}>{s.parentEmail || '—'}</td>
              )}
              <td className={CELL}>{formatDay(s.dateOfBirth)}</td>
              {onRestore && (
                <td className={CELL}>{s.archivedAt && formatEventDay(s.archivedAt, timeZone)}</td>
              )}
              <td className="px-4 py-3 text-end">
                <div className="flex items-center justify-end gap-3">
                  {onRestore && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Restaurer ${s.firstName} ${s.lastName}`}
                      onClick={() => onRestore(s)}
                    >
                      Restaurer
                    </Button>
                  )}
                  <Link
                    href={`/students/${s.id}` as Route}
                    className="text-sm font-medium text-primary hover:underline"
                    aria-label={`Voir la fiche de ${s.firstName} ${s.lastName}`}
                  >
                    Voir →
                  </Link>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
