import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { FormField, FormSheet } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { SheetButtons } from '@/components/ui/sheet-buttons';
import {
  createDirectoryUser,
  DIRECTORY_KEY,
  type DirectoryKind,
  type StaffMutationResult,
} from '@/lib/api/staff';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TITLE: Record<DirectoryKind, string> = {
  teachers: 'Nouvel enseignant',
  parents: 'Nouveau parent',
  staff: 'Nouveau membre du personnel',
};

interface NewAccountSheetProps {
  kind: DirectoryKind;
  onClose: () => void;
  /** With the password to pass on, which is shown once. */
  onCreated: (created: StaffMutationResult) => void;
}

/** Opens an account of the school. */
export function NewAccountSheet({ kind, onClose, onCreated }: NewAccountSheetProps) {
  const qc = useQueryClient();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'firstName' | 'lastName' | 'email', string>>>(
    {},
  );

  const create = useMutation({
    mutationFn: () =>
      createDirectoryUser(kind, {
        email: email.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      }),
    onSuccess: (created) => {
      void qc.invalidateQueries({ queryKey: DIRECTORY_KEY(kind) });
      onCreated(created);
    },
  });

  function submit() {
    const found = {
      ...(!firstName.trim() && { firstName: 'Prénom requis' }),
      ...(!lastName.trim() && { lastName: 'Nom requis' }),
      ...(!EMAIL.test(email.trim()) && { email: 'Email invalide' }),
    };
    setErrors(found);
    if (Object.keys(found).length === 0) create.mutate();
  }

  return (
    <FormSheet
      visible
      title={TITLE[kind]}
      onClose={onClose}
      footer={
        <SheetButtons
          label="Créer"
          onSubmit={submit}
          isSubmitting={create.isPending}
          onClose={onClose}
        />
      }
    >
      <FormField
        label="Prénom"
        required
        value={firstName}
        onChangeText={setFirstName}
        error={errors.firstName}
      />
      <FormField
        label="Nom"
        required
        value={lastName}
        onChangeText={setLastName}
        error={errors.lastName}
      />
      <FormField
        label="Email"
        required
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="prenom@exemple.tn"
      />
      <Refusal error={create.error} />
    </FormSheet>
  );
}
