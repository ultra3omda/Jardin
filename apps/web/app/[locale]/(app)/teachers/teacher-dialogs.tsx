'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { CreateAccountDialog } from '@/components/accounts/create-account-dialog';
import { ConfirmAction } from '@/components/crud/confirm-action';
import { CrudModal } from '@/components/crud/crud-modal';
import { StaffEditForm } from '@/components/crud/staff-form';
import { createTeacher, updateTeacher, type StaffUser } from '@/lib/api/staff';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTerms } from '@/lib/school/use-school-terms';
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
  const terms = useSchoolTerms();
  if (question.kind === 'create') {
    return (
      <CreateAccountDialog
        title={`Ajouter un ${terms.teacher.toLowerCase()}`}
        create={createTeacher}
        refresh="teachers"
        onClose={onClose}
      />
    );
  }

  const { kind, teacher } = question;
  if (kind === 'rename') return <RenameTeacher teacher={teacher} onClose={onClose} />;
  if (kind === 'subjects') return <ManageSubjectsModal teacher={teacher} onClose={onClose} />;
  const name = `${teacher.firstName} ${teacher.lastName}`;
  return (
    <ConfirmAction
      title={`Désactiver le compte de ${name} ?`}
      description="Cette personne ne pourra plus se connecter. Ses cours restent dans l’emploi du temps, marqués « À réattribuer ». Vous pourrez réactiver le compte."
      confirmLabel="Désactiver"
      destructive
      action={(token) => updateTeacher(token, teacher.id, { isActive: false })}
      refresh={['teachers', 'classes']}
      done={`Le compte de ${name} est désactivé.`}
      onClose={onClose}
    />
  );
}

function RenameTeacher({ teacher, onClose }: { teacher: StaffUser; onClose: () => void }) {
  const { teacher: term } = useSchoolTerms();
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
    <CrudModal open title={`Modifier l’${term.toLowerCase()}`} onClose={onClose}>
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
