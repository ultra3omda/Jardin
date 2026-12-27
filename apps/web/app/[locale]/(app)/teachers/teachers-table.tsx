import { BookOpen, Pencil, UserX } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ClosedAccountBadge } from '@/components/accounts/closed-account-badge';
import { PersonCell } from '@/components/accounts/person-cell';
import { ReopenButton } from '@/components/accounts/reopen-button';
import { useEmailText } from '@/components/accounts/use-email-text';
import { Table, TableBody, TableHead, Td, Th, Tr, WIDE_ONLY } from '@/components/ui/data-table';
import { RowMenu } from '@/components/ui/row-menu';
import { StatusChip } from '@/components/ui/status-chip';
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
        {canManage && <Th isActions>{tCommon('actions')}</Th>}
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
      <PersonCell person={teacher} isClosed={isClosed} detail={emailText(teacher.email)} />
      <Td className={cn(WIDE_ONLY, 'break-all text-muted-foreground')}>
        {emailText(teacher.email)}
      </Td>
      <Td>
        {isClosed ? <ClosedAccountBadge /> : <StatusChip role="positive">{t('active')}</StatusChip>}
      </Td>
      <Td className={cn(WIDE_ONLY, 'whitespace-nowrap tabular-nums text-muted-foreground')}>
        {dayOf(teacher.createdAt)}
      </Td>
      {canManage && (
        <Td className="py-1 text-end">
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
  return (
    <RowMenu
      name={name}
      actions={[
        {
          label: tCommon('edit'),
          icon: Pencil,
          onSelect: () => onAsk({ kind: 'edit', teacher }),
        },
        !isNursery && {
          label: tSubjects('title'),
          icon: BookOpen,
          onSelect: () => onAsk({ kind: 'subjects', teacher }),
        },
        {
          label: tAccounts('close'),
          icon: UserX,
          onSelect: () => onAsk({ kind: 'close', teacher }),
          isDestructive: true,
        },
      ]}
    />
  );
}
