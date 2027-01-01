'use client';

import { useTranslations } from 'next-intl';

import { CloseAccountDialog } from '@/components/accounts/close-account-dialog';
import { CorrectAccountDialog } from '@/components/accounts/correct-account-dialog';
import { CreateAccountDialog } from '@/components/accounts/create-account-dialog';
import { useWhatStops } from '@/components/hr/what-stops';
import { createTeacher, updateTeacher, type StaffUser } from '@/lib/api/staff';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { ManageSubjectsModal } from './manage-subjects-modal';

/** What the direction is about to do. */
export type TeacherQuestion =
  | { kind: 'create' }
  | { kind: 'edit' | 'subjects' | 'close'; teacher: StaffUser };

/** The classes and the staff file show the names too. */
const SHOW_TEACHERS = ['teachers', 'classes', 'hr'] as const;

interface Props {
  question: TeacherQuestion;
  onClose: () => void;
}

export function TeacherDialogs({ question, onClose }: Props) {
  const t = useSchoolTexts('teachers');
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
  if (kind === 'edit') {
    return (
      <CorrectAccountDialog
        title={t('edit')}
        person={teacher}
        update={updateTeacher}
        refresh={SHOW_TEACHERS}
        saved={t('saved')}
        notSaved={t('notSaved')}
        onClose={onClose}
      />
    );
  }
  if (kind === 'subjects') return <ManageSubjectsModal teacher={teacher} onClose={onClose} />;
  return <CloseTeacher teacher={teacher} onClose={onClose} />;
}

function CloseTeacher({ teacher, onClose }: { teacher: StaffUser; onClose: () => void }) {
  const t = useTranslations('hr.staff.closing');
  const tAccounts = useTranslations('accounts');
  const tSchedule = useTranslations('schedule');
  const whatStops = useWhatStops(teacher.id);
  const sentences = [
    t('noSignIn'),
    ...whatStops,
    tAccounts('closeText.teachers', { mark: tSchedule('toReassign') }),
    t('rest'),
  ];
  return (
    <CloseAccountDialog
      name={`${teacher.firstName} ${teacher.lastName}`}
      consequence={sentences.join(' ')}
      close={(token) => updateTeacher(token, teacher.id, { isActive: false })}
      refresh={SHOW_TEACHERS}
      onClose={onClose}
    />
  );
}
