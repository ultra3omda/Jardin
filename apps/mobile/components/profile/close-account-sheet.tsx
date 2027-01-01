import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, FormSheet, Text } from '@klasso/ui-mobile';
import { SheetFooter } from '@/components/ui/sheet-footer';
import { closeAccount } from '@/lib/api/auth';
import { useSendOnce } from '@/lib/api/use-send-once';
import { useAuthStore } from '@/lib/auth/store';

/** Puts an end to the account of whoever holds the phone, once they have given its password. */
export function CloseAccountSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const hasStaffFile = role === 'TEACHER' || role === 'STAFF';
  const [password, setPassword] = useState('');
  const [isMissing, setMissing] = useState(false);
  const closing = useMutation({ mutationFn: closeAccount });
  const closeOnce = useSendOnce(closing.mutateAsync);

  function submit() {
    setMissing(!password);
    if (password) closeOnce(password);
  }

  return (
    <FormSheet
      visible
      title={t('profile.closing.question')}
      onClose={onClose}
      isBusy={closing.isPending}
      footer={
        <SheetFooter
          submitLabel={t('profile.closing.confirm')}
          onSubmit={submit}
          onCancel={onClose}
          saving={closing}
          destructive
        />
      }
    >
      <Text variant="hint" style={{ marginBottom: 16 }}>
        {t('profile.closing.text')}
      </Text>
      {hasStaffFile ? (
        <Text variant="hint" style={{ marginBottom: 16 }}>
          {t('profile.closing.staffFile')}
        </Text>
      ) : null}
      <FormField
        label={t('profile.closing.password')}
        required
        value={password}
        onChangeText={setPassword}
        error={isMissing ? t('profile.password.missing') : undefined}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
      />
    </FormSheet>
  );
}
