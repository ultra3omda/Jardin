import type { Control } from 'react-hook-form';

import type { RegisterFormValues } from '@/lib/validation/auth.schemas';

import { TextField } from './text-field';

interface AccountFieldsProps {
  control: Control<RegisterFormValues>;
  /** The invitation was sent to this address: no other one may answer. */
  isEmailLocked: boolean;
}

/** Who the person is, and the password they choose. */
export function AccountFields({ control, isEmailLocked }: AccountFieldsProps) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="admin.firstName"
          label="Prénom"
          autoComplete="given-name"
        />
        <TextField control={control} name="admin.lastName" label="Nom" autoComplete="family-name" />
      </div>
      <TextField
        control={control}
        name="admin.email"
        label="Email"
        type="email"
        autoComplete="email"
        readOnly={isEmailLocked}
        className="read-only:bg-muted"
        hint={
          isEmailLocked
            ? "L'adresse qui a reçu l'invitation. Elle vous servira à vous connecter."
            : undefined
        }
      />
      <TextField
        control={control}
        name="admin.password"
        label="Mot de passe"
        type="password"
        autoComplete="new-password"
        hint="Au moins 12 caractères."
      />
    </>
  );
}
