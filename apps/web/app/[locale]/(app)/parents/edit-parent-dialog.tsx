'use client';

import { changedFields, onlyChanged } from '@ecole-saas/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { updateParent, type ParentAccount, type ParentChanges } from '@/lib/api/parents';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { shownAddress } from '@/lib/validation/account-address';
import { parentSchema, type ParentValues } from '@/lib/validation/parent.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';

interface Props {
  parent: ParentAccount;
  onClose: () => void;
}

/** Corrects the name, the phone and the address. Only what was touched is sent. */
export function EditParentDialog({ parent, onClose }: Props) {
  const t = useTranslations('parents');
  const tAccounts = useTranslations('accounts');
  const tFields = useTranslations('fields');
  const tCommon = useTranslations('common');
  const errorText = useErrorMessage();
  const save = useSaveParent(parent.id, onClose);
  const [opened] = useState(() => valuesOf(parent));
  const hasEmail = opened.email !== '';
  const [schema] = useState(() => parentSchema({ hasEmail }));
  const { register, handleSubmit, formState } = useForm<ParentValues>({
    resolver: useSchemaResolver(schema),
    defaultValues: opened,
  });
  const { errors } = formState;

  const submit = handleSubmit((typed) => {
    const changed = changedFields(opened, typed);
    if (changed.length === 0) return onClose();
    save.mutate(onlyChanged({ ...typed, phone: typed.phone || null }, changed));
  });

  return (
    <Modal
      open
      title={t('edit', { name: `${parent.firstName} ${parent.lastName}` })}
      isBusy={save.isPending}
      onClose={onClose}
    >
      <form noValidate className="space-y-4" onSubmit={submit}>
        <FormField label={tFields('firstName')} error={errors.firstName?.message}>
          <Input required {...register('firstName')} />
        </FormField>
        <FormField label={tFields('lastName')} error={errors.lastName?.message}>
          <Input required {...register('lastName')} />
        </FormField>
        <FormField
          label={tFields('email')}
          error={errors.email?.message}
          hint={tAccounts(hasEmail ? 'emailHint' : 'noEmailHint')}
        >
          <Input type="email" dir="ltr" required={hasEmail} {...register('email')} />
        </FormField>
        <FormField label={tFields('phone')} error={errors.phone?.message}>
          <Input type="tel" dir="ltr" placeholder="+216 22 345 678" {...register('phone')} />
        </FormField>
        {save.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorText(save.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
            {tCommon('cancel')}
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? tCommon('saving') : tCommon('save')}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

const valuesOf = ({ firstName, lastName, email, phone }: ParentAccount): ParentValues => ({
  firstName,
  lastName,
  email: shownAddress(email),
  phone: phone ?? '',
});

function useSaveParent(parentId: string, onSaved: () => void) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: ParentChanges) =>
      updateParent(requireToken(accessToken), parentId, changes),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['parents'] });
      // The files of the children show the name and the address too.
      void queryClient.invalidateQueries({ queryKey: ['parent-relations'] });
      void queryClient.invalidateQueries({ queryKey: ['students'] });
      void queryClient.invalidateQueries({ queryKey: ['student'] });
      onSaved();
    },
  });
}
