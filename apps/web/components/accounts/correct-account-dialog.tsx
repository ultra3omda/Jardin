'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { CrudModal } from '@/components/crud/crud-modal';
import { NotSaved } from '@/components/crud/not-saved';
import { StaffEditForm } from '@/components/crud/staff-form';
import { useSendOnce } from '@/components/crud/use-send-once';
import type { StaffEditInput, StaffUser } from '@/lib/api/staff';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useToast } from '@/lib/ui/use-toast';

interface Props {
  title: string;
  person: StaffUser;
  update: (token: string, id: string, changes: StaffEditInput) => Promise<StaffUser>;
  /** The kinds of data that show the name or the address. */
  refresh: readonly string[];
  saved: string;
  notSaved: string;
  onClose: () => void;
}

/** Corrects the name and the address of somebody who works here. Only what was touched is sent. */
export function CorrectAccountDialog({
  title,
  person,
  update,
  refresh,
  saved,
  notSaved,
  onClose,
}: Props) {
  const token = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const toast = useToast();
  const saving = useMutation({
    mutationFn: (changes: StaffEditInput) => update(requireToken(token), person.id, changes),
    onSuccess: async () => {
      await Promise.all(refresh.map((kind) => queryClient.invalidateQueries({ queryKey: [kind] })));
      toast.success(saved);
      onClose();
    },
  });

  return (
    <CrudModal open title={title} onClose={onClose} isBusy={saving.isPending}>
      <StaffEditForm
        person={person}
        pending={saving.isPending}
        notSaved={<NotSaved what={notSaved} error={saving.error} />}
        onSubmit={useSendOnce(saving.mutateAsync)}
        onCancel={onClose}
      />
    </CrudModal>
  );
}
