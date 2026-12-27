'use client';

import {
  clearSelection,
  isAllSelected,
  isStudentSelected,
  selectAllStudents,
  type StudentSelection,
  toggleStudent,
} from '@ecole-saas/shared';
import { useTranslations } from 'next-intl';
import type { InputHTMLAttributes } from 'react';

import { StudentAvatar } from '@/components/students/student-avatar';
import { Button } from '@/components/ui/button';
import { RowLink, Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { StatusChip } from '@/components/ui/status-chip';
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

/** Shown from the width of a tablet: on a phone a line is the name and the class under it. */
const WIDE_ONLY = 'hidden md:table-cell';
/** The address of a parent is long: it comes last, when there is the room of a computer. */
const WIDEST_ONLY = 'hidden lg:table-cell';
/** 64 pixels on a phone, where a line holds two; 44 beyond. */
const ROW_HEIGHT = 'h-16 md:h-11';
const TICK_CELL = 'w-11 px-0';

/** The pupils of a page. A line opens the file of its pupil, by a click or by Enter. */
export function StudentsTable({ students, ...options }: Props) {
  const t = useSchoolTexts('students');
  return (
    <Table label={t('list')}>
      <Headings pageIds={students.map((s) => s.id)} {...options} />
      <TableBody>
        {students.map((student) => (
          <StudentRow key={student.id} student={student} {...options} />
        ))}
      </TableBody>
    </Table>
  );
}

type Options = Omit<Props, 'students'>;

function Headings({ pageIds, withContact, selection, onRestore }: Options & { pageIds: string[] }) {
  const t = useSchoolTexts('students');
  const tFields = useSchoolTexts('fields');
  const tCommon = useTranslations('common');
  return (
    <TableHead>
      {selection && (
        <Th className={TICK_CELL}>
          <Tick
            aria-label={tCommon('selectAll')}
            checked={isAllSelected(selection.value, pageIds)}
            onChange={(e) =>
              selection.onChange(e.target.checked ? selectAllStudents(pageIds) : clearSelection())
            }
          />
        </Th>
      )}
      <Th>{tFields('name')}</Th>
      <Th className={WIDE_ONLY}>{tFields('class')}</Th>
      {withContact && <Th className={WIDEST_ONLY}>{t('parent')}</Th>}
      <Th className={WIDE_ONLY}>{t('birthDate')}</Th>
      {onRestore && <Th className={WIDE_ONLY}>{t('archivedOn')}</Th>}
      {onRestore && <Th isActions>{tCommon('actions')}</Th>}
    </TableHead>
  );
}

/** A box to tick, in a target of 44 pixels. A click on it never opens the line. */
function Tick(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex h-11 w-11 cursor-pointer items-center justify-center">
      <input type="checkbox" className="h-4 w-4 accent-primary" {...props} />
    </label>
  );
}

function StudentRow({
  student,
  withContact,
  selection,
  onRestore,
}: Options & { student: StudentSummary }) {
  const t = useSchoolTexts('students');
  const tCommon = useTranslations('common');
  const { day, dayOf } = useFormats();
  const name = `${student.firstName} ${student.lastName}`;
  const isTicked = selection !== undefined && isStudentSelected(selection.value, student.id);
  const classroom = student.classroom || (
    <span className="text-muted-foreground">{t('withoutClass')}</span>
  );
  return (
    <Tr href={`/students/${student.id}`} className={isTicked ? 'bg-accent' : undefined}>
      {selection && (
        <Td className={`${TICK_CELL} ${ROW_HEIGHT}`}>
          <Tick
            aria-label={t('select', { name })}
            checked={isTicked}
            onChange={() => selection.onChange(toggleStudent(selection.value, student.id))}
          />
        </Td>
      )}
      <Td className={ROW_HEIGHT}>
        <div className="flex items-center gap-3">
          <StudentAvatar student={student} />
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-medium text-foreground">
              <RowLink>{name}</RowLink>
              {student.status === 'ALUMNI' && (
                <StatusChip domain="student" value={student.status}>
                  {t('former')}
                </StatusChip>
              )}
            </p>
            <p className="text-muted-foreground md:hidden">{classroom}</p>
          </div>
        </div>
      </Td>
      <Td className={WIDE_ONLY}>{classroom}</Td>
      {withContact && (
        <Td className={`${WIDEST_ONLY} break-all text-muted-foreground`}>
          {student.parentEmail || '—'}
        </Td>
      )}
      <Td className={`${WIDE_ONLY} whitespace-nowrap tabular-nums`}>{day(student.dateOfBirth)}</Td>
      {onRestore && (
        <Td className={`${WIDE_ONLY} whitespace-nowrap tabular-nums`}>
          {student.archivedAt && dayOf(student.archivedAt)}
        </Td>
      )}
      {onRestore && (
        <Td className="text-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={tCommon('labelled', { label: t('restore'), value: name })}
            onClick={() => onRestore(student)}
          >
            {t('restore')}
          </Button>
        </Td>
      )}
    </Tr>
  );
}
