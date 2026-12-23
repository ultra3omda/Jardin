'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { CrudModal } from '@/components/crud/crud-modal';
import { StaffCreateForm } from '@/components/crud/staff-form';
import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import type { StaffMutationResult } from '@/lib/api/staff';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import type { CreateStaffValues } from '@/lib/validation/staff.schemas';

interface Props {
  title: string;
  create: (token: string, values: CreateStaffValues) => Promise<StaffMutationResult>;
  /** The kind of data read again once the account is open. */
  refresh: string;
  onClose: () => void;
}

/** Asks who the account is for, opens it, then shows its temporary password. */
export function CreateAccountDialog({ title, create, refresh, onClose }: Props) {
  const errorText = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const open = useMutation({
    mutationFn: (values: CreateStaffValues) => create(requireToken(accessToken), values),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: [refresh] }),
  });

  if (open.data) return <TemporaryPassword account={open.data} onClose={onClose} />;
  return (
    <CrudModal open title={title} onClose={onClose}>
      {open.error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {errorText(open.error)}
        </p>
      )}
      <StaffCreateForm
        submitLabel="Créer"
        pending={open.isPending}
        onSubmit={(values) => open.mutate(values)}
        onCancel={onClose}
      />
    </CrudModal>
  );
}

interface TemporaryPasswordProps {
  account: StaffMutationResult;
  onClose: () => void;
}

/** The server gives it once: only the button closes the dialog. */
function TemporaryPassword({ account, onClose }: TemporaryPasswordProps) {
  return (
    <Modal
      open
      title="Mot de passe temporaire"
      description={`À communiquer à ${account.firstName} ${account.lastName}. Il ne sera plus affiché.`}
      onClose={onClose}
      dismissible={false}
      closeButton={false}
    >
      <code className="block select-all rounded-md bg-muted px-4 py-3 text-center text-lg font-bold text-navy-900">
        {account.tempPassword}
      </code>
      <ModalActions>
        <Button type="button" onClick={onClose}>
          J&apos;ai noté
        </Button>
      </ModalActions>
    </Modal>
  );
}
