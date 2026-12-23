import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { Button } from '@/components/ui/button';
import { updateTeacher, type StaffUser } from '@/lib/api/staff';
import { useSchoolTerms } from '@/lib/school/use-school-terms';
import { formatEventDay } from '@/lib/ui/format-day';
import { cn } from '@/lib/utils';

import type { TeacherQuestion } from './teacher-dialogs';

const CELL = 'px-4 py-3';

interface Props {
  teachers: readonly StaffUser[];
  canManage: boolean;
  onAsk: (question: TeacherQuestion) => void;
}

export function TeachersTable({ teachers, canManage, onAsk }: Props) {
  const terms = useSchoolTerms();
  const columns = ['Nom', 'E-mail', 'Statut', 'Créé le', ...(canManage ? ['Actions'] : [])];

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-sm" aria-label={`Liste des ${terms.teachers.toLowerCase()}`}>
        <thead className="bg-muted/50 text-start text-navy-700">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className={cn(CELL, 'text-start font-medium')}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {teachers.map((teacher) => (
            <TeacherRow key={teacher.id} teacher={teacher} canManage={canManage} onAsk={onAsk} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface RowProps extends Omit<Props, 'teachers'> {
  teacher: StaffUser;
}

function TeacherRow({ teacher, canManage, onAsk }: RowProps) {
  const isClosed = teacher.deletedAt !== null;
  return (
    <tr className={cn('border-t', isClosed && 'bg-muted/40')}>
      <td className={cn(CELL, 'font-medium', isClosed ? 'text-muted-foreground' : 'text-navy-900')}>
        {teacher.firstName} {teacher.lastName}
      </td>
      <td className={cn(CELL, 'text-muted-foreground')}>{teacher.email}</td>
      <td className={CELL}>{isClosed ? <ClosedAccountBadge /> : 'Actif'}</td>
      <td className={cn(CELL, 'text-muted-foreground')}>{formatEventDay(teacher.createdAt)}</td>
      {canManage && (
        <td className={CELL}>
          <TeacherActions teacher={teacher} isClosed={isClosed} onAsk={onAsk} />
        </td>
      )}
    </tr>
  );
}

const ACTIONS = [
  { kind: 'rename', label: 'Modifier' },
  { kind: 'subjects', label: 'Matières' },
  { kind: 'close', label: 'Désactiver' },
] as const;

interface ActionsProps extends Pick<Props, 'onAsk'> {
  teacher: StaffUser;
  isClosed: boolean;
}

function TeacherActions({ teacher, isClosed, onAsk }: ActionsProps) {
  const name = `${teacher.firstName} ${teacher.lastName}`;
  if (isClosed) {
    return (
      <ReopenButton
        name={name}
        reopen={(token) => updateTeacher(token, teacher.id, { isActive: true })}
        refresh={['teachers', 'classes']}
      />
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {ACTIONS.map(({ kind, label }) => (
        <Button
          key={kind}
          type="button"
          variant="outline"
          size="sm"
          aria-label={`${label} ${name}`}
          onClick={() => onAsk({ kind, teacher })}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
