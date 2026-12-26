'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import { useRouter } from '@/i18n/routing';
import { CONVERSATIONS_KEY, openConversation, type Contact } from '@/lib/api/messaging';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

import { ContactPicker } from './contact-picker';

/** Chooses whom to write to, then opens the conversation. Mounted only while it is open. */
export function NewMessageModal({ onClose }: { onClose: () => void }): JSX.Element {
  const t = useSchoolTexts('conversations');
  const tCommon = useTranslations('common');
  const tErrors = useTranslations('fields.errors');
  const accessToken = useAuthStore((s) => s.accessToken);
  const isParent = useAuthStore((s) => s.user?.role === 'PARENT');
  const router = useRouter();
  const errorText = useErrorMessage();
  const pickerRef = useRef<HTMLButtonElement>(null);
  const [recipient, setRecipient] = useState<Contact | null>(null);
  const [isMissing, setMissing] = useState(false);
  const queryClient = useQueryClient();
  const open = useMutation({
    mutationFn: ({ userId }: Contact) => openConversation(requireToken(accessToken), userId),
    // The list stays on screen beside the conversation: it is asked for again, or the new one
    // would be missing from it until its first message. Also when the window was closed meanwhile.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CONVERSATIONS_KEY }),
  });

  function writeTo(contact: Contact): void {
    // Given to `mutate`, it is not called for somebody who closed the window meanwhile.
    open.mutate(contact, {
      onSuccess: ({ id }) => {
        onClose();
        router.push(`/messages/${id}`);
      },
    });
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    setMissing(!recipient);
    if (recipient) writeTo(recipient);
    else pickerRef.current?.focus();
  }

  return (
    <Modal open title={t('new')} onClose={onClose}>
      <form noValidate onSubmit={submit} className="space-y-4">
        <FormField
          label={t('recipient')}
          required
          hint={t(isParent ? 'recipientHintForFamilies' : 'recipientHint')}
          error={isMissing && !recipient ? tErrors('required') : undefined}
        >
          <ContactPicker ref={pickerRef} value={recipient} onChange={setRecipient} />
        </FormField>
        {open.error && (
          <p role="alert" className="text-sm text-negative">
            {errorText(open.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={open.isPending}>
            {t(open.isPending ? 'opening' : 'write')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}
