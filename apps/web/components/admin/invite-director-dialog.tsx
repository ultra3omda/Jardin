'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { CopyLink } from '@/components/admin/copy-link';
import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import type { SentInvite } from '@/lib/api/admin-tenants';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { formatEventDay } from '@/lib/ui/format-day';

const schema = z.object({ email: z.string().trim().email('Adresse e-mail invalide') });

interface InviteDirectorDialogProps {
  title: string;
  description: string;
  /** The address known so far, to check or to correct. */
  email?: string | null;
  send: (email: string) => Promise<SentInvite>;
  /** The school has changed: read it again. */
  onSent: () => void;
  onClose: () => void;
}

/** Asks where to send the invitation, then says whether it left, with its link. */
export function InviteDirectorDialog({
  title,
  description,
  email,
  send,
  onSent,
  onClose,
}: InviteDirectorDialogProps) {
  const errorMessage = useErrorMessage();
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: email ?? '' },
  });
  const sending = useMutation({ mutationFn: send, onSuccess: onSent });

  if (sending.data) return <InvitationSent invite={sending.data} onClose={onClose} />;
  return (
    <Modal open title={title} description={description} onClose={onClose}>
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => sending.mutate(values.email))}
      >
        <FormField label="Adresse e-mail du directeur" error={form.formState.errors.email?.message}>
          <Input type="email" dir="ltr" autoComplete="off" required {...form.register('email')} />
        </FormField>
        {sending.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(sending.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={sending.isPending}>
            {sending.isPending ? 'Envoi en cours…' : "Envoyer l'invitation"}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function InvitationSent({ invite, onClose }: { invite: SentInvite; onClose: () => void }) {
  const lastDay = formatEventDay(invite.expiresAt);
  return (
    <Modal
      open
      title={invite.emailSent ? 'Invitation envoyée' : "L'e-mail n'est pas parti"}
      description={
        invite.emailSent
          ? `L'invitation est partie à ${invite.invitedEmail}.`
          : `Transmettez vous-même ce lien à ${invite.invitedEmail}.`
      }
      onClose={onClose}
    >
      <CopyLink
        label="Lien d'invitation"
        url={invite.url}
        note={`Valable jusqu'au ${lastDay}. Il ouvre l'établissement : ne le donnez qu'à cette personne.`}
      />
      <ModalActions>
        <Button type="button" onClick={onClose}>
          Fermer
        </Button>
      </ModalActions>
    </Modal>
  );
}
