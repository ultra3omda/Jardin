'use client';

import { useMutation } from '@tanstack/react-query';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import { useRouter } from '@/i18n/routing';
import { openConversation, type Contact } from '@/lib/api/messaging';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { ContactPicker } from './contact-picker';

/** Chooses whom to write to, then opens the conversation. Mounted only while it is open. */
export function NewMessageModal({ onClose }: { onClose: () => void }): JSX.Element {
  const accessToken = useAuthStore((s) => s.accessToken);
  const isParent = useAuthStore((s) => s.user?.role === 'PARENT');
  const router = useRouter();
  const errorText = useErrorMessage();
  const pickerRef = useRef<HTMLButtonElement>(null);
  const [recipient, setRecipient] = useState<Contact | null>(null);
  const [isMissing, setMissing] = useState(false);
  const open = useMutation({
    mutationFn: ({ userId }: Contact) => openConversation(requireToken(accessToken), userId),
    onSuccess: ({ id }) => {
      onClose();
      router.push(`/messages/${id}`);
    },
  });

  function submit(event: FormEvent): void {
    event.preventDefault();
    setMissing(!recipient);
    if (recipient) open.mutate(recipient);
    else pickerRef.current?.focus();
  }

  return (
    <Modal open title="Nouveau message" onClose={onClose}>
      <form noValidate onSubmit={submit} className="space-y-4">
        <FormField
          label="Destinataire"
          required
          hint={
            isParent
              ? 'La direction, ou un enseignant de vos enfants.'
              : 'Pour un parent, vous pouvez aussi chercher le nom de son enfant.'
          }
          error={isMissing && !recipient ? 'Choisissez une personne.' : undefined}
        >
          <ContactPicker ref={pickerRef} value={recipient} onChange={setRecipient} />
        </FormField>
        {open.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorText(open.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={open.isPending}>
            {open.isPending ? 'Ouverture…' : 'Écrire'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
