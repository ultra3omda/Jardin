import { useTranslations } from 'next-intl';

import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { useEmailText } from '@/components/accounts/use-email-text';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
import { updateTeacher, type StaffUser } from '@/lib/api/staff';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useIsKindergarten } from '@/lib/school/use-is-kindergarten';
import { cn } from '@/lib/utils';

import type { TeacherQuestion } from './teacher-dialogs';

interface Props {
  teachers: readonly StaffUser[];
  canManage: boolean;
  onAsk: (question: TeacherQuestion) => void;
}

/** Shown from the width of a tablet: a phone keeps the name, the status and the buttons. */
const WIDE_ONLY = 'hidden md:table-cell';

export function TeachersTable({ teachers, canManage, onAsk }: Props) {
  const t = useSchoolTexts('teachers');
  const tFields = useTranslations('fields');
  const tAccounts = useTranslations('accounts');
  const tCommon = useTranslations('common');

  return (
    <Table label={t('list')}>
      <TableHead>
        <Th>{tFields('name')}</Th>
        <Th className={WIDE_ONLY}>{tFields('email')}</Th>
        <Th>{tFields('status')}</Th>
        <Th className={WIDE_ONLY}>{tAccounts('createdOn')}</Th>
        {canManage && <Th>{tCommon('actions')}</Th>}
      </TableHead>
      <TableBody>
        {teachers.map((teacher) => (
          <TeacherRow key={teacher.id} teacher={teacher} canManage={canManage} onAsk={onAsk} />
        ))}
      </TableBody>
    </Table>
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
    <Tr className={cn(isClosed && 'bg-sunken')}>
      <Td className={cn('font-medium', isClosed ? 'text-muted-foreground' : 'text-foreground')}>
        {teacher.firstName} {teacher.lastName}
      </Td>
      <Td className={cn(WIDE_ONLY, 'break-all text-muted-foreground')}>
        {emailText(teacher.email)}
      </Td>
      {/* An open account says so plainly; only the one that is closed takes a chip. */}
      <Td>{isClosed ? <ClosedAccountBadge /> : t('active')}</Td>
      <Td className={cn(WIDE_ONLY, 'whitespace-nowrap tabular-nums text-muted-foreground')}>
        {dayOf(teacher.createdAt)}
      </Td>
      {canManage && (
        <Td className="py-1">
          <TeacherActions teacher={teacher} isClosed={isClosed} onAsk={onAsk} />
        </Td>
      )}
    </Tr>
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
    { kind: 'edit', label: tCommon('edit') },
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
