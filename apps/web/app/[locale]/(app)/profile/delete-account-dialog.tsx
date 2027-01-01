'use client';

import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';

import { FormField } from '@/components/crud/form-page';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal, ModalActions } from '@/components/ui/modal';
import { deleteAccount } from '@/lib/api/client';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { endSession } from '@/lib/auth/session';
import { useAuthStore } from '@/lib/auth/use-auth-store';

interface FormProps {
  accessToken: string;
  onClose: () => void;
}

/** Asks for the password again: the open session may be somebody else's. */
export function DeleteAccountDialog({ open, ...form }: FormProps & { open: boolean }) {
  const t = useTranslations('profile.closing');
  const role = useAuthStore((s) => s.user?.role);
  const hasStaffFile = role === 'TEACHER' || role === 'STAFF';
  return (
    <Modal
      open={open}
      size="sm"
      title={t('question')}
      description={hasStaffFile ? `${t('text')} ${t('staffFile')}` : t('text')}
      onClose={form.onClose}
      dismissible={false}
      closeButton={false}
    >
      <DeleteAccountForm {...form} />
    </Modal>
  );
}

/** Apart, so that closing the dialog forgets the password typed. */
function DeleteAccountForm({ accessToken, onClose }: FormProps) {
  const t = useTranslations('profile.closing');
  const tCommon = useTranslations('common');
  const tFields = useTranslations('fields');
  const errorMessage = useErrorMessage();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(password ? null : tFields('errors.required'));
    if (!password) return;
    setIsDeleting(true);
    try {
      await deleteAccount(accessToken, password);
    } catch (reason) {
      setError(errorMessage(reason));
      setIsDeleting(false);
      return;
    }
    await endSession('account-deleted');
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-4">
      <FormField label={t('password')} error={error}>
        <Input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </FormField>
      <ModalActions>
        <Button type="button" variant="outline" onClick={onClose} disabled={isDeleting}>
          {tCommon('cancel')}
        </Button>
        <Button type="submit" variant="destructive" disabled={isDeleting}>
          {isDeleting ? t('running') : t('confirm')}
        </Button>
      </ModalActions>
    </form>
  );
}
