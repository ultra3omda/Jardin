import { useTranslations } from 'next-intl';

import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { useEmailText } from '@/components/accounts/use-email-text';
import { Button } from '@/components/ui/button';
import { WideTable } from '@/components/ui/wide-table';
import { updateTeacher, type StaffUser } from '@/lib/api/staff';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useIsKindergarten } from '@/lib/school/use-is-kindergarten';
import { cn } from '@/lib/utils';

import type { TeacherQuestion } from './teacher-dialogs';

const CELL = 'px-4 py-3';

interface Props {
  teachers: readonly StaffUser[];
  canManage: boolean;
  onAsk: (question: TeacherQuestion) => void;
}

export function TeachersTable({ teachers, canManage, onAsk }: Props) {
  const t = useSchoolTexts('teachers');
  const tFields = useTranslations('fields');
  const tAccounts = useTranslations('accounts');
  const tCommon = useTranslations('common');
  const columns = [
    tFields('name'),
    tFields('email'),
    tFields('status'),
    tAccounts('createdOn'),
    ...(canManage ? [tCommon('actions')] : []),
  ];

  return (
    <WideTable label={t('list')}>
      <thead className="bg-muted/50 text-navy-700">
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
    </WideTable>
  );
}

interface RowProps extends Omit<Props, 'teachers'> {
  teacher: StaffUser;
}

function TeacherRow({ teacher, canManage, onAsk }: RowProps) {
  const t = useTranslations('accounts');
  const emailText = useEmailText();
  const { dayOf } = useFormats();
  const isClosed = teacher.deletedAt !== null;
  return (
    <tr className={cn('border-t', isClosed && 'bg-muted/40')}>
      <td className={cn(CELL, 'font-medium', isClosed ? 'text-muted-foreground' : 'text-navy-900')}>
        {teacher.firstName} {teacher.lastName}
      </td>
      <td className={cn(CELL, 'text-muted-foreground')}>{emailText(teacher.email)}</td>
      <td className={CELL}>{isClosed ? <ClosedAccountBadge /> : t('active')}</td>
      <td className={cn(CELL, 'text-muted-foreground')}>{dayOf(teacher.createdAt)}</td>
      {canManage && (
        <td className={CELL}>
          <TeacherActions teacher={teacher} isClosed={isClosed} onAsk={onAsk} />
        </td>
      )}
    </tr>
  );
}

interface ActionsProps extends Pick<Props, 'onAsk'> {
  teacher: StaffUser;
  isClosed: boolean;
}

function TeacherActions({ teacher, isClosed, onAsk }: ActionsProps) {
  const tSubjects = useTranslations('subjects');
  const tAccounts = useTranslations('accounts');
  const tCommon = useTranslations('common');
  const isNursery = useIsKindergarten();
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
  const actions = [
    { kind: 'rename', label: tCommon('edit') },
    ...(isNursery ? [] : ([{ kind: 'subjects', label: tSubjects('title') }] as const)),
    { kind: 'close', label: tAccounts('close') },
  ] as const;
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map(({ kind, label }) => (
        <Button
          key={kind}
          type="button"
          variant="outline"
          size="sm"
          aria-label={tCommon('labelled', { label, value: name })}
          onClick={() => onAsk({ kind, teacher })}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
