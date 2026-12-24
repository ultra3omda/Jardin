'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { CopyLink } from '@/components/admin/copy-link';
import { ltr } from '@/components/admin/left-to-right';
import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { SELECT_CLASS } from '@/components/ui/field-styles';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { createInviteToken, type CreateInviteTokenResult } from '@/lib/api/admin-invite-tokens';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

/** How many days a link may work. The shortest are said in hours. */
const DURATIONS = [1, 2, 7, 30];
const LONGEST_IN_HOURS = 2;
const HOURS_PER_DAY = 24;

const schema = z.object({
  invitedEmail: z.string().trim().toLowerCase().min(1).email(),
  expiresInDays: z.coerce.number(),
});

/** Lets somebody create their own school. The link is given once: the API keeps no copy of it. */
export function CreateInviteModal({ onClose }: { onClose: () => void }) {
  const t = useTranslations('platform.invites');
  const tCommon = useTranslations('common');
  const errorMessage = useErrorMessage();
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({
    resolver: useSchemaResolver(schema),
    defaultValues: { invitedEmail: '', expiresInDays: 7 },
  });
  const creation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) =>
      createInviteToken(requireToken(accessToken), values),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin', 'invite-tokens'] }),
  });

  const durationOf = (days: number) =>
    days > LONGEST_IN_HOURS
      ? t('days', { count: days })
      : t('hours', { count: days * HOURS_PER_DAY });

  if (creation.data) return <InvitationCreated invite={creation.data} onClose={onClose} />;
  return (
    <Modal
      open
      title={t('new')}
      description={t('newText')}
      onClose={onClose}
      isBusy={creation.isPending}
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit((values) => creation.mutate(values))}
      >
        <FormField label={t('email')} error={formState.errors.invitedEmail?.message}>
          <Input {...register('invitedEmail')} type="email" dir="ltr" autoComplete="off" required />
        </FormField>
        <FormField label={t('validFor')}>
          <select {...register('expiresInDays')} className={SELECT_CLASS}>
            {DURATIONS.map((days) => (
              <option key={days} value={days}>
                {durationOf(days)}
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
          <Button type="button" variant="outline" onClick={onClose} disabled={creation.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={creation.isPending}>
            {creation.isPending ? tCommon('pleaseWait') : t('submit')}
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
  const t = useTranslations('platform.invites');
  const tSchools = useTranslations('schools');
  const tCommon = useTranslations('common');
  const { dayOf } = useFormats();
  return (
    <Modal
      open
      title={t('created')}
      description={t.rich('createdText', { email: invite.invitedEmail ?? '', ltr })}
      onClose={onClose}
      dismissible={false}
      closeButton={false}
    >
      <CopyLink
        label={tSchools('invitation.link')}
        url={invite.url}
        note={t('validUntil', { day: dayOf(invite.expiresAt) })}
      />
      <ModalActions>
        <Button type="button" onClick={onClose}>
          {tCommon('close')}
        </Button>
      </ModalActions>
    </Modal>
  );
}
