'use client';

import { useTranslations } from 'next-intl';

import { CloseAccountDialog } from '@/components/accounts/close-account-dialog';
import { CorrectAccountDialog } from '@/components/accounts/correct-account-dialog';
import { CreateAccountDialog } from '@/components/accounts/create-account-dialog';
import { createStaff, updateStaff, type StaffUser } from '@/lib/api/staff';

import { useWhatStops } from './what-stops';

/** What the direction is about to do. */
export type StaffQuestion = { kind: 'create' } | { kind: 'edit' | 'close'; person: StaffUser };

/** Their names are in the staff file as well. */
export const STAFF_KINDS = ['staff', 'hr'] as const;

interface Props {
  question: StaffQuestion;
  onClose: () => void;
}

export function StaffDialogs({ question, onClose }: Props) {
  const t = useTranslations('hr');
  if (question.kind === 'create') {
    return (
      <CreateAccountDialog
        title={t('staff.add')}
        create={createStaff}
        refresh="staff"
        addedWithoutAccess={t('staff.saved')}
        onClose={onClose}
      />
    );
  }
  const { kind, person } = question;
  if (kind === 'close') return <CloseAccount person={person} onClose={onClose} />;
  return (
    <CorrectAccountDialog
      title={t('staff.edit')}
      person={person}
      update={updateStaff}
      refresh={STAFF_KINDS}
      saved={t('staff.saved')}
      notSaved={t('staff.notSaved')}
      onClose={onClose}
    />
  );
}

interface PersonProps {
  person: StaffUser;
  onClose: () => void;
}

function CloseAccount({ person, onClose }: PersonProps) {
  const t = useTranslations('hr.staff.closing');
  const whatStops = useWhatStops(person.id);
  // Without access there is no sign-in to lose, and no family to warn.
  const sentences = person.hasAccess
    ? [t('noSignIn'), ...whatStops, t('rest')]
    : [...whatStops, t('restNoAccess')];
  return (
    <CloseAccountDialog
      name={`${person.firstName} ${person.lastName}`}
      consequence={sentences.join(' ')}
      close={(token) => updateStaff(token, person.id, { isActive: false })}
      refresh={STAFF_KINDS}
      onClose={onClose}
    />
  );
}
