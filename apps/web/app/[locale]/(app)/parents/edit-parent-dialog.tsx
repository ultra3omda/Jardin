'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { updateParent, type ParentAccount, type ParentChanges } from '@/lib/api/parents';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { editStaffSchema } from '@/lib/validation/staff.schemas';

/** 8 to 40 digits, spaces or phone punctuation, as the API takes them. */
const PHONE = /^[+0-9 ().-]{8,40}$/;

const parentSchema = editStaffSchema.extend({
  phone: z
    .string()
    .trim()
    .refine((phone) => phone === '' || PHONE.test(phone), 'Un numéro a au moins 8 chiffres.'),
});
type ParentValues = z.infer<typeof parentSchema>;

interface Props {
  parent: ParentAccount;
  onClose: () => void;
}

/** Corrects the name and the phone. The address identifies the account: it does not change here. */
export function EditParentDialog({ parent, onClose }: Props) {
  const errorText = useErrorMessage();
  const save = useSaveParent(parent.id, onClose);
  const { register, handleSubmit, formState } = useForm<ParentValues>({
    resolver: zodResolver(parentSchema),
    defaultValues: {
      firstName: parent.firstName,
      lastName: parent.lastName,
      phone: parent.phone ?? '',
    },
  });
  const { errors } = formState;

  return (
    <Modal
      open
      title={`Modifier ${parent.firstName} ${parent.lastName}`}
      description={parent.email}
      onClose={onClose}
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={handleSubmit(({ phone, ...names }) =>
          save.mutate({ ...names, phone: phone || null }),
        )}
      >
        <FormField label="Prénom" error={errors.firstName?.message}>
          <Input required {...register('firstName')} />
        </FormField>
        <FormField label="Nom" error={errors.lastName?.message}>
          <Input required {...register('lastName')} />
        </FormField>
        <FormField label="Téléphone" error={errors.phone?.message}>
          <Input type="tel" dir="ltr" placeholder="+216 22 345 678" {...register('phone')} />
        </FormField>
        {save.error && (
          <p role="alert" className="text-sm text-destructive">
            {errorText(save.error)}
          </p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={save.isPending}>
            Annuler
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </ModalActions>
      </form>
    </Modal>
  );
}

function useSaveParent(parentId: string, onSaved: () => void) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes: ParentChanges) =>
      updateParent(requireToken(accessToken), parentId, changes),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['parents'] });
      // The files of the children show the name too.
      void queryClient.invalidateQueries({ queryKey: ['parent-relations'] });
      onSaved();
    },
  });
}
