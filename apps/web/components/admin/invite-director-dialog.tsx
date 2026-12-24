'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { CopyLink } from '@/components/admin/copy-link';
import { ltr } from '@/components/admin/left-to-right';
import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import type { SentInvite } from '@/lib/api/admin-tenants';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

const schema = z.object({ email: z.string().trim().min(1).email().max(254) });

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
  const t = useTranslations('schools');
  const tCommon = useTranslations('common');
  const errorMessage = useErrorMessage();
  const form = useForm<z.infer<typeof schema>>({
    resolver: useSchemaResolver(schema),
    defaultValues: { email: email ?? '' },
  });
  const sending = useMutation({ mutationFn: send, onSuccess: onSent });

  if (sending.data) return <InvitationSent invite={sending.data} onClose={onClose} />;
  return (
    <Modal
      open
      title={title}
      description={description}
      onClose={onClose}
      isBusy={sending.isPending}
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => sending.mutate(values.email))}
      >
        <FormField label={t('directorEmail')} error={form.formState.errors.email?.message}>
          <Input type="email" dir="ltr" autoComplete="off" required {...form.register('email')} />
        </FormField>
        {sending.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage(sending.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={sending.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={sending.isPending}>
            {sending.isPending ? tCommon('sending') : t('invitation.send')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

/** Only its button closes it: the link could not be found again. */
function InvitationSent({ invite, onClose }: { invite: SentInvite; onClose: () => void }) {
  const t = useTranslations('schools.invitation');
  const tCommon = useTranslations('common');
  const { dayOf } = useFormats();
  const { emailSent, invitedEmail: email } = invite;
  return (
    <Modal
      open
      title={t(emailSent ? 'sent' : 'notSent')}
      description={t.rich(emailSent ? 'sentTo' : 'passOn', { email, ltr })}
      onClose={onClose}
      dismissible={false}
      closeButton={false}
    >
      <CopyLink
        label={t('link')}
        url={invite.url}
        note={t('opensSchool', { day: dayOf(invite.expiresAt) })}
      />
      <ModalActions>
        <Button type="button" onClick={onClose}>
          {tCommon('close')}
        </Button>
      </ModalActions>
    </Modal>
  );
}
