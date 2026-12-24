'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { CopyLink } from '@/components/admin/copy-link';
import { SELECT_CLASS } from '@/components/admin/new-school-fields';
import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { createInviteToken, type CreateInviteTokenResult } from '@/lib/api/admin-invite-tokens';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { formatEventDay } from '@/lib/ui/format-day';

const DURATIONS = [
  { days: 1, label: '24 heures' },
  { days: 2, label: '48 heures' },
  { days: 7, label: '7 jours' },
  { days: 30, label: '30 jours' },
];

const schema = z.object({
  invitedEmail: z.string().trim().toLowerCase().email('Adresse e-mail invalide'),
  expiresInDays: z.coerce.number(),
});

/** Lets somebody create their own school. The link is given once: the API keeps no copy of it. */
export function CreateInviteModal({ onClose }: { onClose: () => void }) {
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { invitedEmail: '', expiresInDays: 7 },
  });
  const creation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) =>
      createInviteToken(requireToken(accessToken), values),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'invite-tokens'] }),
  });

  if (creation.data) return <InvitationCreated invite={creation.data} onClose={onClose} />;
  return (
    <Modal
      open
      title="Inviter à créer une école"
      description="La personne invitée inscrira elle-même son école et la dirigera."
      onClose={onClose}
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((values) => creation.mutate(values))}
      >
        <FormField label="Adresse e-mail" error={formState.errors.invitedEmail?.message}>
          <Input
            {...register('invitedEmail')}
            type="email"
            dir="ltr"
            autoComplete="off"
            placeholder="direction@ecole.tn"
            required
          />
        </FormField>
        <FormField label="Lien valable pendant">
          <select {...register('expiresInDays')} className={SELECT_CLASS}>
            {DURATIONS.map(({ days, label }) => (
              <option key={days} value={days}>
                {label}
              </option>
            ))}
          </select>
        </FormField>
        {creation.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(creation.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" disabled={creation.isPending}>
            {creation.isPending ? 'Création en cours…' : "Créer l'invitation"}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

interface InvitationCreatedProps {
  invite: CreateInviteTokenResult;
  onClose: () => void;
}

/** Only the button closes it: the link could not be found again. */
function InvitationCreated({ invite, onClose }: InvitationCreatedProps) {
  return (
    <Modal
      open
      title="Invitation créée"
      description={`Transmettez ce lien à ${invite.invitedEmail} : aucun e-mail n'est envoyé, et il ne sera plus affiché.`}
      onClose={onClose}
      dismissible={false}
      closeButton={false}
    >
      <CopyLink
        label="Lien d'invitation"
        url={invite.url}
        note={`Valable jusqu'au ${formatEventDay(invite.expiresAt)}.`}
      />
      <ModalActions>
        <Button type="button" onClick={onClose}>
          Fermer
        </Button>
      </ModalActions>
    </Modal>
  );
}
