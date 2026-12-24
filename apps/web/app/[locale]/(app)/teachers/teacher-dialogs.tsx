'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { CloseAccountDialog } from '@/components/accounts/close-account-dialog';
import { CreateAccountDialog } from '@/components/accounts/create-account-dialog';
import { CrudModal } from '@/components/crud/crud-modal';
import { StaffEditForm } from '@/components/crud/staff-form';
import { createTeacher, updateTeacher, type StaffUser } from '@/lib/api/staff';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import type { EditStaffValues } from '@/lib/validation/staff.schemas';

import { ManageSubjectsModal } from './manage-subjects-modal';

/** What the direction is about to do. */
export type TeacherQuestion =
  | { kind: 'create' }
  | { kind: 'rename' | 'subjects' | 'close'; teacher: StaffUser };

interface Props {
  question: TeacherQuestion;
  onClose: () => void;
}

export function TeacherDialogs({ question, onClose }: Props) {
  const t = useSchoolTexts('teachers');
  const tAccounts = useTranslations('accounts');
  const tSchedule = useTranslations('schedule');
  if (question.kind === 'create') {
    return (
      <CreateAccountDialog
        title={t('add')}
        create={createTeacher}
        refresh="teachers"
        onClose={onClose}
      />
    );
  }

  const { kind, teacher } = question;
  if (kind === 'rename') return <RenameTeacher teacher={teacher} onClose={onClose} />;
  if (kind === 'subjects') return <ManageSubjectsModal teacher={teacher} onClose={onClose} />;
  return (
    <CloseAccountDialog
      name={`${teacher.firstName} ${teacher.lastName}`}
      consequence={tAccounts('closeText.teachers', { mark: tSchedule('toReassign') })}
      close={(token) => updateTeacher(token, teacher.id, { isActive: false })}
      refresh={['teachers', 'classes', 'hr']}
      onClose={onClose}
    />
  );
}

function RenameTeacher({ teacher, onClose }: { teacher: StaffUser; onClose: () => void }) {
  const t = useSchoolTexts('teachers');
  const errorText = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const rename = useMutation({
    mutationFn: (names: EditStaffValues) =>
      updateTeacher(requireToken(accessToken), teacher.id, names),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['teachers'] });
      // The pages of the classes show the name too.
      void queryClient.invalidateQueries({ queryKey: ['classes'] });
      onClose();
    },
  });

  return (
    <CrudModal open title={t('edit')} onClose={onClose}>
      {rename.error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {errorText(rename.error)}
        </p>
      )}
      <StaffEditForm
        defaultValues={{ firstName: teacher.firstName, lastName: teacher.lastName }}
        pending={rename.isPending}
        onSubmit={(names) => rename.mutate(names)}
        onCancel={onClose}
      />
    </CrudModal>
  );
}
