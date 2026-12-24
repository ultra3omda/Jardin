'use client';

import { changedFields } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { CloseAccountDialog } from '@/components/accounts/close-account-dialog';
import { CreateAccountDialog } from '@/components/accounts/create-account-dialog';
import { CrudModal } from '@/components/crud/crud-modal';
import { NotSaved } from '@/components/crud/not-saved';
import { StaffEditForm } from '@/components/crud/staff-form';
import { useSendOnce } from '@/components/crud/use-send-once';
import { createStaff, updateStaff, type StaffUser } from '@/lib/api/staff';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';
import type { EditStaffValues } from '@/lib/validation/staff.schemas';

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
        onClose={onClose}
      />
    );
  }
  const { kind, person } = question;
  if (kind === 'edit') return <CorrectAccount person={person} onClose={onClose} />;
  return <CloseAccount person={person} onClose={onClose} />;
}

interface PersonProps {
  person: StaffUser;
  onClose: () => void;
}

function CorrectAccount({ person, onClose }: PersonProps) {
  const t = useTranslations('hr');
  const { id, firstName, lastName, email } = person;
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const stored: EditStaffValues = { firstName, lastName, email };
  const saving = useMutation({
    mutationFn: (values: EditStaffValues) => {
      const changes = changedFields(stored, values).map((field) => [field, values[field]]);
      return updateStaff(requireToken(token), id, Object.fromEntries(changes));
    },
    onSuccess: async () => {
      await Promise.all(
        STAFF_KINDS.map((kind) => queryClient.invalidateQueries({ queryKey: [kind] })),
      );
      toast.success(t('staff.saved'));
      onClose();
    },
  });

  return (
    <CrudModal open title={t('staff.edit')} onClose={onClose} dismissible={false}>
      <StaffEditForm
        defaultValues={stored}
        pending={saving.isPending}
        notSaved={<NotSaved what={t('staff.notSaved')} error={saving.error} />}
        onSubmit={useSendOnce(saving.mutateAsync)}
        onCancel={onClose}
      />
    </CrudModal>
  );
}

function CloseAccount({ person, onClose }: PersonProps) {
  const t = useTranslations('hr.staff.closing');
  const whatStops = useWhatStops(person.id);
  return (
    <CloseAccountDialog
      name={`${person.firstName} ${person.lastName}`}
      consequence={[t('noSignIn'), ...whatStops, t('rest')].join(' ')}
      close={(token) => updateStaff(token, person.id, { isActive: false })}
      refresh={STAFF_KINDS}
      onClose={onClose}
    />
  );
}
