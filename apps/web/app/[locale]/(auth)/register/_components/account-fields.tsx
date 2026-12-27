import { useTranslations } from 'next-intl';
import type { Control } from 'react-hook-form';

import { NEW_PASSWORD_MIN, type RegisterFormValues } from '@/lib/validation/auth.schemas';

import { PasswordField } from '../../_components/password-field';
import { TextField } from '../../_components/text-field';

interface AccountFieldsProps {
  control: Control<RegisterFormValues>;
  /** The invitation was sent to this address: no other one may answer. */
  isEmailLocked: boolean;
}

/** Who the person is, and the password they choose. */
export function AccountFields({ control, isEmailLocked }: AccountFieldsProps) {
  const t = useTranslations('auth');
  const tFields = useTranslations('fields');

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField
          control={control}
          name="admin.firstName"
          label={tFields('firstName')}
          autoComplete="given-name"
        />
        <TextField
          control={control}
          name="admin.lastName"
          label={tFields('lastName')}
          autoComplete="family-name"
        />
      </div>
      <TextField
        control={control}
        name="admin.email"
        label={tFields('email')}
        type="email"
        autoComplete="email"
        dir="ltr"
        readOnly={isEmailLocked}
        className="read-only:bg-sunken"
        hint={isEmailLocked ? t('invited.address') : undefined}
      />
      <PasswordField
        control={control}
        name="admin.password"
        label={t('password')}
        hint={t('passwordHint', { min: NEW_PASSWORD_MIN })}
        autoComplete="new-password"
      />
    </>
  );
}
