'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { CreateAccountDialog } from '@/components/accounts/create-account-dialog';
import { ConfirmAction } from '@/components/crud/confirm-action';
import { CrudModal } from '@/components/crud/crud-modal';
import { NotSaved } from '@/components/crud/not-saved';
import { StaffEditForm } from '@/components/crud/staff-form';
import { useSendOnce } from '@/components/crud/use-send-once';
import { createStaff, updateStaff, type StaffUser } from '@/lib/api/staff';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { ofPerson } from '@/lib/ui/of-person';
import { useToast } from '@/lib/ui/use-toast';
import { changedFields } from '@/lib/validation/changed-fields';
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
  if (question.kind === 'create') {
    return (
      <CreateAccountDialog
        title="Ajouter un employé"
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
      toast.success('Employé enregistré.');
      onClose();
    },
  });

  return (
    <CrudModal open title="Modifier l’employé" onClose={onClose} dismissible={false}>
      <StaffEditForm
        defaultValues={stored}
        pending={saving.isPending}
        notSaved={<NotSaved what="L’employé n’est pas enregistré." error={saving.error} />}
        onSubmit={useSendOnce(saving.mutateAsync)}
        onCancel={onClose}
      />
    </CrudModal>
  );
}

function CloseAccount({ person, onClose }: PersonProps) {
  const name = `${person.firstName} ${person.lastName}`;
  const whatStops = useWhatStops(person.id);
  return (
    <ConfirmAction
      title={`Désactiver le compte ${ofPerson(name)} ?`}
      description={`Cette personne ne pourra plus se connecter. ${whatStops} Ses rendez-vous à venir seront annulés, et les familles prévenues. Ses fiches de paie restent dans la liste. Vous pourrez réactiver le compte, mais pas ses contrats.`}
      confirmLabel="Désactiver"
      destructive
      action={(token) => updateStaff(token, person.id, { isActive: false })}
      refresh={STAFF_KINDS}
      done={`Le compte ${ofPerson(name)} est désactivé.`}
      onClose={onClose}
    />
  );
}
